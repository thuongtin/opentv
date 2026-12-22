import assert from 'node:assert/strict';
import dns from 'node:dns/promises';
import { mkdtemp, rm } from 'node:fs/promises';
import { syncBuiltinESMExports } from 'node:module';
import os, { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { referencePlan } from '../shared/canvas-inputs.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { compatibleVideoModel } from '../shared/media-model.ts';
import { validateCanvasNodeInputs } from '../shared/node-validation.ts';
import type { CanvasDocument, CanvasNode, ProviderConfig, VideoOrder } from '../shared/types.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { configureCompatibleProxy, listCompatibleModels, testCompatibleConnection } from '../server/providers/compatible.ts';
import { generateCompatibleVideo, recoverCompatibleVideo } from '../server/providers/compatible-video.ts';
import { prepareReferences, publicMedia, referenceReview } from '../server/providers/reference-inputs.ts';
import { lookupReferenceVideo } from '../server/providers/reference-video.ts';
import { ProviderService } from '../server/providers/store.ts';
import { videoChannelHash } from '../server/providers/video-submission.ts';
import { confirmRun, reviewRun } from '../server/workflows/run-review.ts';
import { VALID_MP4_BUFFER, VALID_PNG_BUFFER } from './fixtures/media.ts';

const providerId = 'refs';
const apiKey = 'offline';
const mode = 'reference-to-video';
const runway = 'https://api.dev.runwayml.com';
const router = 'https://openrouter.ai';
const seedance = 'bytedance/seedance-2.0';
const references = { audio: [], videos: [], links: [] };
const provider = (baseUrl: string): ProviderConfig => ({
  id: providerId, kind: 'openai-compatible', name: 'Studio', baseUrl, apiKey, enabled: true,
});
function request(baseUrl: string, model: string) {
  const [descriptor] = compatibleCatalog({ providerId, baseUrl }, readCompatibleCatalog([{ id: model }]));
  return { baseUrl, model, providerId, descriptor, apiKey, mode, prompt: 'Ocean', idempotencyKey: 'order',
    referenceImages: [VALID_PNG_BUFFER], references, referenceReview: referenceReview(descriptor, provider(baseUrl), 1, references) };
}

async function setup(t: TestContext, extra: Partial<CanvasNode['data']>) {
  const dir = await mkdtemp(join(tmpdir(), 'reference-orders-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new ProjectStore(dir);
  const service = new ProviderService(join(dir, 'config.json'));
  await service.upsertProvider({ ...provider(router), defaultVideoModel: seedance });
  const { project, canvas } = await store.createProject({ name: 'Confirmation' });
  const ids = [project.id, canvas.id] as const;
  const { node } = await store.addNode(...ids, { type: 'video', data: { providerId, mode, prompt: 'Ocean',
    referenceLinks: [{ kind: 'video', url: 'https://media.example/clip.mp4' }], ...extra } });
  const current = await store.getCanvas(...ids);
  return { store, service, project, ids, current, node };
}

test('OpenRouter default reference model routes an unselected node through explicit confirmation', async t => {
  const { store, service, project, ids, current, node } = await setup(t, {});
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return Response.json({ data: url.endsWith('/videos/models') ? [{ id: seedance }] : [] });
  });
  const models = await service.listModels({ providerId });
  assert.equal(compatibleVideoModel(models, undefined, providerId)?.id, seedance);
  const review = await reviewRun(store, ...ids, { all: true }, current.revision!, models, () => true, service);
  assert.equal(review.rows[0].state, 'confirm');
  assert.equal(review.rows[0].references?.protocol, 'openrouter-reference');
  assert.equal(review.rows[0].references?.videos, 1);
  assert.throws(() => confirmRun(review, { signature: '', selections: {} }, current, models, project));
  const approval = confirmRun(review, { signature: review.signature, selections: {} }, current, models, project);
  assert.deepEqual(approval.referenceReviews.get(node.id), review.rows[0].references);
  assert.deepEqual(calls, [router + '/api/v1/models', router + '/api/v1/videos/models']);
});

test('local HTTP catalog and probe still serve text and images with a manual reference declaration', async t => {
  const baseUrl = 'http://127.0.0.1:9000/v1';
  const { descriptor } = request(runway, 'seedance2');
  const customModels = [{ ...descriptor, compatible: { ...descriptor.compatible!, source: 'manual' as const,
    declared: { protocol: 'runway-reference' as const } } }];
  const opts = { baseUrl, providerId, apiKey, customModels, preview: true };
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, baseUrl + '/models');
    return Response.json({ data: [{ id: 'writer', modality: 'text' }, { id: 'paint', modality: 'image' }] });
  });
  assert.equal((await testCompatibleConnection(opts)).ok, true);
  const models = await listCompatibleModels(opts);
  assert.deepEqual(models.filter(m => m.available !== false).map(m => m.id).sort(), ['paint', 'writer']);
});

for (const [base, path, model, protocol] of [
  [runway, '/v1', 'seedance2', 'runway-reference'],
  [router, '/api/v1', seedance, 'openrouter-reference'],
] as const) {
  test(model + ' recovers the accepted order across equivalent API roots in both directions', async t => {
    const calls: string[] = [];
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      calls.push(url);
      assert.notEqual(init.method, 'POST');
      return Response.json({ id: 'job', status: base === runway ? 'RUNNING' : 'pending' });
    });
    for (const [from, to] of [[base, base + path], [base + path, base]]) {
      const order = { taskId: 'job', take: { modelId: model, providerId }, compatible: { providerId, protocol },
        accountHash: videoChannelHash(providerId, protocol, from, apiKey) } as VideoOrder;
      await recoverCompatibleVideo(order, provider(to), new Map(), async () => {});
      await assert.rejects(recoverCompatibleVideo(order, { ...provider(to), apiKey: 'changed' }, new Map(), async () => {}));
    }
    assert.deepEqual(calls, Array(2).fill(base + path + (base === runway ? '/tasks/job' : '/videos/job')));
  });

  test(model + ' retains an uncertain submission across equivalent API roots', async t => {
    const post = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 502 }));
    const tasks = new Map();
    await assert.rejects(generateCompatibleVideo(request(base, model), tasks), /502/);
    await assert.rejects(generateCompatibleVideo(request(base + path, model), tasks), /outcome unknown/);
    assert.equal(post.mock.callCount(), 1);
  });
}

test('Runway result download and recovery use proxy DNS and reject unsafe literal URLs before fetch', async t => {
  const lookup = t.mock.method(dns, 'lookup', async () => { throw new Error('DNS unavailable'); });
  syncBuiltinESMExports();
  configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTPS_PROXY: 'http://127.0.0.1:1' });
  t.after(() => { lookup.mock.restore(); syncBuiltinESMExports(); configureCompatibleProxy({}); });
  const url = 'https://cdn.example/result.mp4?expires=1';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (target: string, init: RequestInit & { dispatcher?: unknown }) => {
    assert.ok(init.dispatcher);
    calls.push(target);
    if (init.method === 'POST') return Response.json({ id: 'job' });
    if (target === url) {
      assert.equal(init.redirect, 'error');
      assert.equal(new Headers(init.headers).has('authorization'), false);
      return new Response(VALID_MP4_BUFFER);
    }
    return Response.json({ id: 'job', status: 'SUCCEEDED', output: [url] });
  });
  const signal = new AbortController().signal;
  for (const target of ['http://cdn.example', 'https://user@cdn.example', 'https://cdn.example:8443',
    'https://cdn.example/#', 'https://localhost', 'https://a.local', 'https://a.internal',
    'https://127.0.0.1', 'https://[::1]', 'https://192.0.2.10']) {
    await assert.rejects(publicMedia(target, 50, signal, true), { code: 'UNSAFE_URL' });
  }
  assert.equal(calls.length, 0);
  let order!: VideoOrder;
  const opts = request(runway, 'seedance2');
  const result = await generateCompatibleVideo({ ...opts, onReceipt: async receipt => {
    order = { ...receipt, id: 'order', canvasId: 'canvas', nodeId: 'node',
      take: { id: 'take', createdAt: '', prompt: opts.prompt, providerId, modelId: opts.model } } as VideoOrder;
  } }, new Map());
  assert.deepEqual(result.outputs[0].buffer, VALID_MP4_BUFFER);
  assert.deepEqual(await recoverCompatibleVideo(order, provider(runway), new Map(), async () => {}), VALID_MP4_BUFFER);
  assert.equal(lookup.mock.callCount(), 0);
  assert.deepEqual(calls, [runway + '/v1/text_to_video', runway + '/v1/tasks/job', url, runway + '/v1/tasks/job', url]);
});

test('planned stage3d inputs count only an actual capture', () => {
  const node = { type: 'video', id: 'v', data: { mode } } as CanvasNode;
  const source = { type: 'stage3d', id: 's', data: {} } as CanvasNode;
  const canvas = { nodes: [source, node], edges: [{ source: 's', target: 'v' }] } as CanvasDocument;
  const count = () => referencePlan(canvas, node, new Set(['s'])).images;
  assert.equal(count(), 0);
  source.data.stage3d = { cameras: [{ id: 'c', lastCapturePath: 'capture.png' }] } as typeof source.data.stage3d;
  assert.equal(count(), 1);
  canvas.edges = [];
  assert.equal(count(), 0);
});

for (const extra of [{ negativePrompt: 'rain' }, { seed: 0 }]) {
  test('canvas and review reject reference ' + Object.keys(extra)[0] + ' before confirmation', async t => {
    const { store, service, ids, current, node } = await setup(t, { model: seedance, ...extra });
    const models = [request(router, seedance).descriptor];
    assert.equal(validateCanvasNodeInputs(current, node, { models })?.code, 'video_ref_unsupported');
    await assert.rejects(reviewRun(store, ...ids, { all: true }, current.revision!, models, () => true, service),
      { code: 'video_ref_unsupported' });
  });
}

test('reference temp directory failures omit the local path', async t => {
  const path = join(tmpdir(), 'missing-private-directory', 'no-child');
  const temp = t.mock.method(os, 'tmpdir', () => path);
  syncBuiltinESMExports();
  t.after(() => { temp.mock.restore(); syncBuiltinESMExports(); });
  await assert.rejects(prepareReferences([], references), { code: 'video_ref_invalid' });
});

test('reference result filesystem failures omit local paths and preserve the paid result', async t => {
  const path = join(tmpdir(), 'missing-private-directory', 'no-child');
  const temp = t.mock.method(os, 'tmpdir', () => path);
  t.after(() => temp.mock.restore());
  const updates: string[] = [];
  t.mock.method(globalThis, 'fetch', async (target: string) => target.endsWith('/content')
    ? new Response(VALID_MP4_BUFFER) : Response.json({ id: 'job', status: 'completed' }));
  await assert.rejects(lookupReferenceVideo({ apiKey, baseUrl: router, model: seedance, once: true,
    signal: new AbortController().signal, update: async status => { updates.push(status); } },
  'openrouter-reference', 'job', 'unused'), error => error instanceof Error && !error.message.includes(path));
  assert.deepEqual(updates, ['succeeded']);
});

test('an explicit 404 marks the dispatch rejected and never triggers an automatic retry', async t => {
  const post = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }));
  const rejected = t.mock.fn();
  const tasks = new Map();
  await assert.rejects(generateCompatibleVideo({ ...request(router, seedance), onDispatchRejected: rejected }, tasks), /404/);
  assert.equal(rejected.mock.callCount(), 1);
  assert.equal(post.mock.callCount(), 1);
  assert.equal(tasks.size, 0);
});
