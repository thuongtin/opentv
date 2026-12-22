import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { withReferenceDependencies } from '../shared/canvas-inputs.ts';
import { validateCanvasNodeInputs } from '../shared/node-validation.ts';
import type { CanvasDocument, CanvasNode, ModelDescriptor, ProviderConfig } from '../shared/types.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { ProviderService } from '../server/providers/store.ts';
import { generateCompatibleImage, generateCompatibleText, testCompatibleConnection } from '../server/providers/compatible.ts';
import { generateCompatibleVideo } from '../server/providers/compatible-video.ts';
import { canResolveCompatibleVideo } from '../server/providers/provider-support.ts';
import { referenceReview } from '../server/providers/reference-inputs.ts';
import { lookupReferenceVideo } from '../server/providers/reference-video.ts';
import { lookupRunwayVideo } from '../server/providers/runway-video.ts';
import { appendTextPath } from '../server/providers/text-url.ts';
import { reviewRun } from '../server/workflows/run-review.ts';
import { needsProviderSetupForNode } from '../web/src/utils/providerReadiness.ts';
import { VALID_PNG_BUFFER } from './fixtures/media.ts';

const runway = 'https://api.dev.runwayml.com';
const router = 'https://openrouter.ai';
const apiKey = 'offline';
const providerId = 'studio';
const provider = (baseUrl: string): ProviderConfig => ({
  id: providerId, name: 'Studio', kind: 'openai-compatible', enabled: true, apiKey, baseUrl,
});
const descriptor = (baseUrl: string, id: string) =>
  compatibleCatalog({ baseUrl, providerId }, readCompatibleCatalog([{ id }]))[0];
const refs = { videos: [], audio: [], links: [] };
const lookup = { apiKey, once: true, signal: new AbortController().signal, update: async () => {} };

async function setup(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'reference-routing-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return { store: new ProjectStore(dir), service: new ProviderService(join(dir, 'config.json')) };
}

for (const [baseUrl, model] of [[runway, 'seedance2'], [router, 'bytedance/seedance-2.0']]) {
  test(model + ' rejects other modes on canvas before collecting references', () => {
    const models = [descriptor(baseUrl, model)];
    for (const mode of ['text-to-video', 'image-to-video', 'video-to-video', 'first-last-frame']) {
      const node = { id: 'v', type: 'video', data: { mode, model, providerId, prompt: 'Ocean' } } as CanvasNode;
      assert.equal(validateCanvasNodeInputs(undefined, node, { models })?.code, 'video_ref_role');
    }
  });

  test(model + ' rejects a changed mode during server review before reading credentials', async t => {
    const { store, service } = await setup(t);
    const { project, canvas } = await store.createProject({ name: 'Modes' });
    const ids = [project.id, canvas.id] as const;
    await store.addNode(...ids, { type: 'video', data: { providerId, model, mode: 'text-to-video', prompt: 'Ocean' } });
    const read = t.mock.method(service, 'listProviders', async () => []);
    const current = await store.getCanvas(...ids);
    await assert.rejects(reviewRun(store, ...ids, { all: true }, current.revision!, [descriptor(baseUrl, model)],
      () => true, service), { code: 'video_ref_role' });
    assert.equal(read.mock.callCount(), 0);
  });
}

test('bare Runway root agrees across catalog, readiness, frame submission and recovery', async t => {
  const model = 'veo3.1';
  const mode = 'first-last-frame';
  const entry = descriptor(runway, model);
  const node = { type: 'video', data: { model, mode, providerId } } as CanvasNode;
  const account = { mode: 'byok' as const, signedIn: false, connectorInstalled: true, checkedAt: '' };
  assert.equal(entry.compatible?.protocol, 'runway-video');
  assert.equal(canResolveCompatibleVideo(provider(runway), model), true);
  assert.equal(needsProviderSetupForNode(node, account, [provider(runway)], true, [entry]), false);
  const urls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    urls.push(url);
    return init.method === 'POST' ? new Response(null, { status: 400 }) : Response.json({ id: 'job', status: 'RUNNING' });
  });
  await assert.rejects(generateCompatibleVideo({ baseUrl: runway, providerId, model, descriptor: entry, mode, apiKey,
    prompt: 'Ocean', duration: 4, image: VALID_PNG_BUFFER, lastImage: VALID_PNG_BUFFER }, new Map()), /400/);
  await lookupRunwayVideo({ ...lookup, baseUrl: runway, model }, 'job', 'unused');
  assert.deepEqual(urls, [runway + '/v1/image_to_video', runway + '/v1/tasks/job']);
});

test('bare OpenRouter root shares the same API prefix for text, SDK, images and ordinary video', async t => {
  const urls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string | URL) => {
    urls.push(String(url));
    return new Response(null, { status: 400 });
  });
  const common = { baseUrl: router, providerId, apiKey, prompt: 'Ocean' };
  await assert.rejects(generateCompatibleText({ ...common, model: 'text', messages: [] }));
  await assert.rejects(generateCompatibleImage({ ...common, model: 'image' }));
  const model = 'studio-video';
  const [entry] = compatibleCatalog(common, readCompatibleCatalog([{ id: model, modality: 'video' }]));
  await assert.rejects(generateCompatibleVideo({ ...common, model, descriptor: entry, mode: 'text-to-video' }, new Map()));
  assert.deepEqual(urls, ['chat/completions', 'images/generations', 'videos'].map(path => router + '/api/v1/' + path));
  assert.equal(appendTextPath(new URL(router), '').href, router + '/api/v1');
  assert.equal(appendTextPath(new URL(router + '/api/v1/'), 'chat/completions').href, router + '/api/v1/chat/completions');
  assert.equal(appendTextPath(new URL('https://relay.example/custom/'), 'chat/completions').pathname, '/custom/chat/completions');
});

test('a probe of a different gateway discards saved reference overrides like the catalog preview', async t => {
  const { service } = await setup(t);
  const entry = descriptor(runway, 'seedance2');
  const saved = { ...entry, compatible: { ...entry.compatible!, source: 'manual' as const,
    declared: { protocol: 'runway-reference' as const } } };
  await service.upsertProvider({ ...provider('https://relay.example/v1'), customModels: [saved] });
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return Response.json({ data: [{ id: 'text', modality: 'text' }] });
  });
  const draft = { baseUrl: 'http://new.example/v1', apiKey: 'draft' };
  assert.equal((await service.testProvider(providerId, draft)).ok, true);
  assert.equal((await service.testProvider(providerId, { ...draft, catalogOnly: true })).ok, true);
  assert.deepEqual(calls, Array(2).fill(draft.baseUrl + '/models'));
});

test('legacy compatible metadata without a declaration never throws or enables a relay implicitly', async t => {
  const model = 'seedance2';
  const baseUrl = runway + '/v1';
  const current = descriptor(baseUrl, model);
  const legacy = { ...current, compatible: { protocol: 'runway-reference', source: 'manual' } } as ModelDescriptor;
  const relay = { ...provider('https://relay.example/custom'), customModels: [legacy] };
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) =>
    init.method === 'POST' ? new Response(null, { status: 400 }) : Response.json({ data: [] }));
  assert.equal((await testCompatibleConnection({ ...relay, baseUrl: relay.baseUrl!, providerId })).ok, true);
  assert.equal(canResolveCompatibleVideo(relay, model), false);
  const review = referenceReview(legacy, provider(baseUrl), 1, refs);
  await assert.rejects(generateCompatibleVideo({ baseUrl, model, apiKey, providerId, descriptor: legacy, references: refs,
    referenceReview: review, referenceImages: [VALID_PNG_BUFFER], mode: 'reference-to-video', prompt: 'Ocean' }, new Map()), /400/);
});

test('reference senders accept uppercase resolution suffixes and send canonical values', async t => {
  const sent: string[] = [];
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body));
    sent.push(body.resolution ?? body.ratio);
    return new Response(null, { status: 400 });
  });
  for (const [baseUrl, model] of [[runway, 'seedance2'], [router, 'bytedance/seedance-2.0']]) {
    const entry = descriptor(baseUrl, model);
    const review = referenceReview(entry, provider(baseUrl), 1, refs);
    await assert.rejects(generateCompatibleVideo({ baseUrl, model, apiKey, providerId, descriptor: entry, references: refs,
      referenceReview: review, referenceImages: [VALID_PNG_BUFFER], mode: 'reference-to-video', prompt: 'Ocean',
      resolution: '720P' }, new Map()), /400/);
  }
  assert.deepEqual(sent, ['1280:720', '720p']);
});

test('OpenRouter status reads preserve transient transport failures for the lookup retry policy', async t => {
  const failures = [new TypeError('stream closed', { cause: { code: 'ECONNRESET' } }), new DOMException('', 'TimeoutError')];
  t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({ start(c) { c.error(failures[0]); } })));
  const request = { ...lookup, baseUrl: router, model: 'bytedance/seedance-2.0' };
  while (failures.length) {
    await assert.rejects(lookupReferenceVideo(request, 'openrouter-reference', 'job', 'unused'), error => error === failures[0]);
    failures.shift();
  }
});

test('reference aliases schedule locked images before consumer nodes', () => {
  for (const mode of ['ref2v', 'reference_to_video']) {
    const canvas = { consistencyLock: { locked: true, characterIds: ['hero'] }, edges: [],
      nodes: [{ type: 'image', id: 'image' }, { type: 'video', id: 'video', data: { mode } }] } as unknown as CanvasDocument;
    const graph = withReferenceDependencies(canvas, [{ id: 'hero', name: 'Hero', kind: 'character', refNodeId: 'image',
      description: '', visualPrompt: '' }]);
    assert.equal(graph.edges.length, 1);
    assert.equal(canvas.edges.length, 0);
  }
});
