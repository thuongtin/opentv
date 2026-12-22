import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { modelMatchesMediaMode } from '../shared/model-capabilities.ts';
import { evaluateCanvasNodeAvailability, videoSettingChanges } from '../web/src/components/canvas/nodeModelAvailability.ts';
import { reviewRow } from '../shared/run-review.ts';
import { collectConsumedNodeMediaRefs, explicitFrameIssue, resolveFirstLastFrameEntries, validateCanvasNodeInputs } from '../shared/node-validation.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { generateCompatibleVideo } from '../server/providers/compatible-video.ts';
import { createWorkflowProviderAdapter, ProviderService } from '../server/providers/store.ts';
import { WorkflowExecutor } from '../server/workflows/executor.ts';
import { makeValidPng, VALID_MP4_BUFFER } from './fixtures/media.ts';

const model = 'veo3.1';
const channel = { providerId: 'custom-runway', baseUrl: 'https://api.dev.runwayml.com/v1/' };
const mode = 'first-last-frame';
const [descriptor] = compatibleCatalog(channel, readCompatibleCatalog([{ id: model }]));
const first = makeValidPng(10, 20, 30);
const last = makeValidPng(30, 20, 10);
const options = { ...channel, model, descriptor, apiKey: 'fixture', mode, prompt: 'Ocean',
  duration: 8, aspectRatio: '9:16', resolution: '720p', image: first, lastImage: last };

test('only the exact Runway host and dual-frame models get the positioned image contract', () => {
  for (const id of [model, 'veo3.1_fast']) {
    const [entry] = compatibleCatalog(channel, readCompatibleCatalog([{ id }]));
    assert.equal(entry.compatible?.protocol, 'runway-video');
    assert.equal(entry.compatible?.audioControl, 'unsupported');
    assert.deepEqual(entry.supportedModes, [mode]);
    assert.equal(modelMatchesMediaMode(entry, 'video', mode), true);
    assert.equal(modelMatchesMediaMode(entry, 'video', 'reference-to-video'), false);
  }
  for (const row of [
    { id: 'gen4_turbo', modality: 'video', capabilities: { first_last_frame: true } },
    { id: model, capabilities: { first_frame: false } },
    { id: model, capabilities: { first_last_frame: false } },
    { id: model, capabilities: { max_input_images: 1 } },
    { id: model, supported_modes: ['image-to-video'] },
    { id: model, protocol: 'openai-videos' },
    { id: model, enabled: false },
  ]) {
    const [entry] = compatibleCatalog(channel, readCompatibleCatalog([row]));
    assert.equal(entry.available, false);
    assert.equal(modelMatchesMediaMode(entry, 'video', mode), false);
  }
  for (const baseUrl of ['https://relay.example/v1', 'https://api.dev.runwayml.com.example/v1',
    'https://api.dev.runwayml.com/v2', 'http://api.dev.runwayml.com/v1']) {
    const [entry] = compatibleCatalog({ ...channel, baseUrl }, readCompatibleCatalog([
      { id: model, type: 'video', capabilities: { protocol: 'runway-video', first_last_frame: true } },
    ]));
    assert.equal(entry.available, false);
  }
});

test('semantic frame ports take precedence over asset roles and reference ports never count', () => {
  const entries = [
    { key: 'b', targetHandle: 'last_frame', role: 'first_frame' as const },
    { key: 'a', targetHandle: 'first_frame', role: 'reference' as const },
  ];
  assert.equal(explicitFrameIssue(entries), undefined);
  assert.deepEqual(resolveFirstLastFrameEntries(entries), { firstFrame: entries[1], lastFrame: entries[0] });
  assert.equal(explicitFrameIssue([{ ...entries[0], targetHandle: 'ref_image' }, entries[1]]), 'video_flf_missing_last_frame');
  assert.equal(explicitFrameIssue([{ role: 'first_frame' }, { role: 'first_frame' }]), 'video_flf_missing_last_frame');
});

test('manual video model runs reversed local frames in position order and rejects implicit pairs', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'runway-frames-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  const { providerId, baseUrl } = channel;
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl, apiKey: options.apiKey,
    customModels: [{ id: model, name: model, displayName: model, modality: 'video', providerId,
      providerKind: 'openai-compatible', categories: ['FIRST-LAST-FRAME'], costTier: 'standard', supportedModes: [mode] }] });
  const calls: string[] = [];
  const output = 'https://cdn.example/movie.mp4';
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return new Response(null, { status: 404 });
    calls.push(url);
    const headers = new Headers(init.headers);
    assert.equal(init.redirect, url === baseUrl + 'tasks/task-1' ? 'manual' : 'error');
    if (url === output) {
      assert.equal(headers.has('Authorization'), false);
      return new Response(VALID_MP4_BUFFER);
    }
    assert.equal(headers.get('Authorization'), 'Bearer ' + options.apiKey);
    assert.equal(headers.get('X-Runway-Version'), '2024-11-06');
    if (url === baseUrl + 'tasks/task-1') return Response.json({ id: 'task-1', status: 'SUCCEEDED', output: [output] });
    assert.equal(url, baseUrl + 'image_to_video');
    assert.equal(init.method, 'POST');
    assert.deepEqual(JSON.parse(String(init.body)), {
      model, duration: 8, ratio: '720:1280', audio: false, promptText: 'Ocean',
      promptImage: [
        { position: 'first', uri: 'data:image/png;base64,' + first.toString('base64') },
        { position: 'last', uri: 'data:image/png;base64,' + last.toString('base64') },
      ],
    });
    return Response.json({ id: 'task-1' });
  });
  const store = new ProjectStore(root);
  const { project, canvas } = await store.createProject({ name: 'Frames' });
  const executor = new WorkflowExecutor(store, createWorkflowProviderAdapter(service));
  const start = await store.saveAssetBuffer(project.id, { buffer: first, filename: 'a.png', kind: 'image', role: 'first_frame' });
  const end = await store.saveAssetBuffer(project.id, { buffer: last, filename: 'b.png', kind: 'image', role: 'end_frame' });
  const refA = { ...start, role: 'reference' as const };
  const refB = { ...end, role: 'reference' as const };
  const data = { providerId, model, mode, prompt: 'Ocean', aspectRatio: '9:16' as const, durationSec: 8, resolution: '720p', generateAudio: true };
  for (const [inputAssets, code] of [
    [[start], 'video_flf_missing_last_frame'], [[end], 'video_flf_missing_first_frame'],
    [[refA, refB], 'video_flf_missing_frames'], [[start, refB], 'video_flf_missing_last_frame'],
    [[refA, end], 'video_flf_missing_first_frame'], [[start, end, refA], 'video_frame_reference_conflict'],
  ] as const) {
    const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: { ...data, inputAssets: [...inputAssets] } });
    assert.equal(validateCanvasNodeInputs(canvas, node, { models: [descriptor] })?.code, code);
    await assert.rejects(executor.runNode(project.id, canvas.id, node.id, { requiredProviderId: providerId }), { code });
  }
  assert.deepEqual(calls, []);
  const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: { ...data, inputAssets: [end, start] } });
  await executor.runNode(project.id, canvas.id, node.id, { requiredProviderId: providerId });
  assert.deepEqual(calls, [baseUrl + 'image_to_video', baseUrl + 'tasks/task-1', output]);
  const saved = (await store.getCanvas(project.id, canvas.id)).nodes.find(n => n.id === node.id)!;
  assert.equal(saved.data.status, 'completed');
  assert.equal(saved.data.outputAssets?.[0].kind, 'video');
});

test('unsupported specs, extra images and first-frame-only APIs never dispatch', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  let dispatched = 0;
  const relay = { ...channel, baseUrl: 'https://gateway.example/v1' };
  const [generic] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model, type: 'video',
    capabilities: { first_frame: true, first_last_frame: true, max_reference_images: 3 } }]));
  assert.equal(modelMatchesMediaMode(generic, 'video', mode), false);
  for (const invalid of [
    { ...relay, descriptor: generic }, { descriptor: { ...descriptor, supportsFirstLastFrame: false } },
    { descriptor: { ...descriptor, providerId: 'other' } }, { frameIssue: 'video_flf_missing_frames' as const }, { mode: 'image-to-video' }, { image: undefined }, { lastImage: undefined },
    { image: undefined, lastImage: undefined, referenceImages: [first, last] }, { referenceImages: [makeValidPng(1, 2, 3)] },
    { duration: 5 }, { resolution: '2K' }, { aspectRatio: '1:1' }, { video: first }, { apiKey: '' },
    { lastImage: 'http://example.org/image' }, { lastImage: Buffer.concat([last, Buffer.alloc(4 * 1024 * 1024)]) },
  ]) {
    await assert.rejects(generateCompatibleVideo({ ...options, ...invalid, beforeDispatch: async () => { dispatched++; } }, new Map()));
  }
  assert.equal(dispatched, 0);
  assert.equal(fetch.mock.callCount(), 0);
});

test('uncertain POST and poll failures never replay a paid submission', async t => {
  let posts = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (init.method === 'POST') {
      if (++posts === 1) throw new DOMException('Timeout', 'TimeoutError');
      return Response.json({ id: 'job' });
    }
    return Response.json({ id: 'job', status: 'UNKNOWN' });
  });
  const tasks = new Map();
  const run = (idempotencyKey: string) => generateCompatibleVideo({ ...options, idempotencyKey }, tasks);
  await assert.rejects(run('first'), /Timeout/);
  await assert.rejects(run('first'), /outcome unknown/);
  await assert.rejects(run('second'), /Unknown Runway/);
  await assert.rejects(run('second'), /Unknown Runway/);
  assert.equal(posts, 2);
});

async function frameCase(t: TestContext, durationSec?: number) {
  const root = await mkdtemp(path.join(tmpdir(), 'frame-review-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const store = new ProjectStore(root);
  const service = new ProviderService(path.join(root, 'config.json'));
  const { providerId, baseUrl } = channel;
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl, apiKey: options.apiKey,
    customModels: [{ ...descriptor, compatible: undefined, aliases: ['Film'] }] });
  const { project, canvas } = await store.createProject({ name: 'Frame check', aspectRatio: '16:9' });
  const start = await store.saveAssetBuffer(project.id, { buffer: first, filename: 'start.png', kind: 'image', role: 'first_frame' });
  const end = await store.saveAssetBuffer(project.id, { buffer: last, filename: 'end.png', kind: 'image', role: 'end_frame' });
  const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: {
    providerId, model, mode, durationSec, prompt: 'Clouds', inputAssets: [start, end],
  } });
  const submitted: Array<{ promptText: string; duration: number; promptImage: unknown[] }> = [];
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return new Response(null, { status: 404 });
    calls.push(url);
    if (init.method === 'POST') {
      submitted.push(JSON.parse(String(init.body)));
      return Response.json({ id: 'clip' });
    }
    if (url.endsWith('/tasks/clip')) return Response.json({ id: 'clip', status: 'SUCCEEDED', output: ['https://cdn.example/clip'] });
    return new Response(VALID_MP4_BUFFER);
  });
  const adapter = createWorkflowProviderAdapter(service);
  const executor = new WorkflowExecutor(store, adapter);
  return { store, service, project, canvas, node, adapter, executor, submitted, calls };
}

test('locked character images stay out of first-last-frame runs while their prompt remains', async t => {
  const { store, project, canvas, node, executor, submitted } = await frameCase(t, 8);
  const hero = await store.saveAssetBuffer(project.id, { buffer: makeValidPng(4, 5, 6), filename: 'hero.png', kind: 'image' });
  const entities = [{ id: 'hero', kind: 'character' as const, name: 'Hero', description: '', visualPrompt: 'blue coat',
    refAssetPath: hero.relativePath }];
  await store.updateProject(project.id, { entities });
  await store.updateCanvas(project.id, canvas.id, { consistencyLock: { locked: true, characterIds: ['hero'] } });
  const locked = await store.getCanvas(project.id, canvas.id);
  await executor.runWorkflow(project.id, canvas.id, { all: true });
  assert.equal(submitted.length, 1);
  assert.match(submitted[0].promptText, /blue coat/);
  assert.equal(submitted[0].promptImage.length, 2);
  assert.deepEqual(collectConsumedNodeMediaRefs(locked, node, { entities }).map(ref => ref.relativePath),
    node.data.inputAssets!.map(ref => ref.relativePath));
});

test('an interrupted lookup body retries only the accepted Runway task', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url);
    if (init.method === 'POST') return Response.json({ id: 'clip' });
    if (calls.length === 2) return new Response(new ReadableStream({
      start(controller) { controller.error(new TypeError('terminated', { cause: new Error('reset') })); },
    }));
    return Response.json({ id: 'clip', status: 'FAILED' });
  });
  await assert.rejects(generateCompatibleVideo(options, new Map()), /generation failed/);
  assert.deepEqual(calls, ['image_to_video', 'tasks/clip', 'tasks/clip'].map(path => channel.baseUrl + path));
});

test('canvas checks frame roles for uniquely resolved video IDs, prefixes and aliases', async t => {
  const { canvas, node } = await frameCase(t, 8);
  const runway = { ...descriptor, aliases: ['Film'] };
  const other = { ...descriptor, providerId: 'other', compatible: undefined };
  const invalid = (id: string, models: (typeof descriptor)[] = [runway], providerId?: string) => validateCanvasNodeInputs(canvas, {
    ...node, data: { ...node.data, providerId, model: id, inputAssets: node.data.inputAssets!.map(ref => ({ ...ref, role: 'reference' })) },
  }, { models })?.code;
  for (const id of [channel.providerId + '/' + model, model, 'FiLM']) {
    assert.equal(invalid(id), 'video_flf_missing_frames', id);
  }
  assert.equal(invalid('FILM', [runway], channel.providerId), 'video_flf_missing_frames');
  assert.equal(invalid(model, [runway, other]), undefined);
  assert.equal(invalid(model, [runway, { ...other, providerKind: 'openai-compatible', available: false }]), 'video_flf_missing_frames');
  assert.equal(invalid('film', [runway, { ...other, id: 'film' }]), undefined);
  assert.equal(invalid(channel.providerId + '/' + model, [runway, other], 'other'), undefined);
});

test('Runway uses the displayed four seconds and preflights unsupported node and project ratios', async t => {
  const { service, project, canvas, node, store, adapter, executor, submitted, calls } = await frameCase(t);
  const models = await service.listModels({ providerId: channel.providerId });
  const providers = await service.listProviders();
  for (const aspectRatio of ['1:1', 'auto'] as const) {
    const invalid = { ...node, data: { ...node.data, aspectRatio, durationSec: 8 } };
    assert.equal(reviewRow(canvas, invalid, models, new Set([node.id])).state, 'blocked');
    await assert.rejects(adapter.validateMediaBindings([invalid]), /aspect ratio/);
  }
  assert.equal(reviewRow(canvas, node, models, new Set([node.id]), '1:1').state, 'blocked');
  await store.updateProject(project.id, { aspectRatio: '1:1' });
  await assert.rejects(executor.runWorkflow(project.id, canvas.id, { all: true }), /aspect ratio/);
  assert.deepEqual(calls, []);
  await store.updateProject(project.id, { aspectRatio: '16:9' });
  for (const catalog of [models, []]) {
    const result = evaluateCanvasNodeAvailability({ node, models: catalog, providers, accountStatus: null,
      modelsLoaded: !!catalog.length, modelWarnings: [], forExecution: true, isZh: false });
    assert.equal(result.ready, true);
    assert.ok(result.videoSpec);
    assert.equal(result.videoSpec.durationSec, 4);
    assert.deepEqual(videoSettingChanges([node], { [node.id]: result.videoSpec }, { models: catalog, providers }), []);
  }
  const result = await executor.runNode(project.id, canvas.id, node.id, {
    expectedVideoSpecs: { [node.id]: { durationSec: 4, resolution: '720p' } },
  });
  assert.equal(submitted[0].duration, 4);
  assert.equal(result.node.data.takeHistory?.at(-1)?.durationSec, 4);
});

test('Runway closes non-success submission, lookup and download response bodies', async t => {
  const cancelled: number[] = [];
  let failAt = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const stage = init.method === 'POST' ? 0 : url.endsWith('/tasks/clip') ? 1 : 2;
    if (stage === failAt) return new Response(new ReadableStream({ cancel() { cancelled.push(stage); } }), { status: 403 });
    return Response.json({ id: 'clip', status: 'SUCCEEDED', output: ['https://cdn.example/out'] });
  });
  for (; failAt < 3; failAt++) await assert.rejects(generateCompatibleVideo(options, new Map()), /HTTP 403/);
  assert.deepEqual(cancelled, [0, 1, 2]);
});

test('manual Runway models coexist with unbound video, image and audio routes without probing /models', async t => {
  const { service } = await frameCase(t);
  await service.upsertProvider({ id: 'atlascloud', enabled: false });
  const relay = 'https://relay.example/v1';
  await service.upsertProvider({ id: 'relay', kind: 'openai-compatible', baseUrl: relay, apiKey: options.apiKey });
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    requests.push(url);
    return url === relay + '/models' ? Response.json({ data: [
      { id: 'sora-2', type: 'video' }, { id: 'gpt-image-1' }, { id: 'tts-1' },
    ] }) : new Response(null, { status: 404 });
  });
  const { warnings } = await service.listModelsWithWarnings({ refresh: true });
  assert.deepEqual(warnings.filter(w => w.code === 'provider_catalog_failed'), []);
  for (const id of [model, channel.providerId + '/' + model]) {
    assert.equal((await service.resolveModel(id, 'video')).provider.id, channel.providerId);
  }
  for (const [id, type] of [['sora-2', 'video'], ['gpt-image-1', 'image'], ['tts-1', 'audio']] as const) {
    assert.equal((await service.resolveModel(id, type)).provider.id, 'relay');
  }
  assert.ok(requests.length && requests.every(url => url === relay + '/models'));
});

test('Runway normalizes HTTPS origin and port without accepting alternate hosts or URL components', () => {
  for (const baseUrl of ['HTTPS://API.DEV.RUNWAYML.COM:443/v1/', 'https://api.dev.runwayml.com:443/v1']) {
    const [entry] = compatibleCatalog({ ...channel, baseUrl }, readCompatibleCatalog([{ id: model }]));
    assert.equal(entry.compatible?.protocol, 'runway-video');
  }
  for (const baseUrl of ['https://user@api.dev.runwayml.com/v1', 'https://api.dev.runwayml.com:8443/v1',
    channel.baseUrl + '?test', channel.baseUrl + '#test', channel.baseUrl + 'other']) {
    const [entry] = compatibleCatalog({ ...channel, baseUrl }, readCompatibleCatalog([{ id: model, type: 'video' }]));
    assert.equal(entry.available, false);
  }
});

test('Runway preserves a submission body timeout and never resubmits the uncertain task', async t => {
  const timeout = new DOMException('Reading the response timed out', 'TimeoutError');
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(new ReadableStream({
    start(controller) { controller.error(timeout); },
  })));
  const tasks = new Map();
  const run = (baseUrl = options.baseUrl) => generateCompatibleVideo({ ...options, baseUrl, idempotencyKey: 'timeout' }, tasks);
  await assert.rejects(run(), error => error === timeout);
  await assert.rejects(run('https://API.DEV.RUNWAYML.COM:443/v1/'), /outcome unknown/);
  assert.equal(fetch.mock.callCount(), 1);
});

test('an explicit first port and local end role can name the same loop frame in either order', () => {
  const start = { key: 'loop.png', targetHandle: 'first_frame' };
  const end = { key: start.key, role: 'end_frame' as const };
  for (const entries of [[start, end], [end, start]]) {
    assert.equal(explicitFrameIssue(entries), undefined);
    assert.deepEqual(resolveFirstLastFrameEntries(entries), { firstFrame: start, lastFrame: end });
  }
  assert.equal(resolveFirstLastFrameEntries([start, { key: start.key, role: 'reference' }]).lastFrame, undefined);
  const roleStart = { key: start.key, role: 'first_frame' as const };
  assert.deepEqual(resolveFirstLastFrameEntries([end, roleStart]), { firstFrame: roleStart, lastFrame: end });
});

test('direct Runway dispatch reports the same invalid ratio as workflow preflight', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  await assert.rejects(generateCompatibleVideo({ ...options, aspectRatio: 'auto' }, new Map()),
    { name: 'NodeValidationError', message: /aspect ratio/ });
  assert.equal(fetch.mock.callCount(), 0);
});

test('a pinned Runway default preserves frame roles and specs in canvas and binding checks', async t => {
  const { service, adapter, node, canvas, executor, store, project, submitted } = await frameCase(t);
  await service.upsertProvider({ id: channel.providerId, defaultVideoModel: model });
  const models = await service.listModels({ providerId: channel.providerId });
  const data = { ...node.data, model: undefined };
  const inputs = data.inputAssets!.map(asset => ({ ...asset, role: 'reference' as const }));
  assert.equal(validateCanvasNodeInputs(canvas, { ...node, data: { ...data, inputAssets: inputs } }, { models })?.code,
    'video_flf_missing_frames');
  assert.equal(reviewRow(canvas, { ...node, data }, models, new Set([node.id]), '1:1').state, 'blocked');
  await assert.rejects(adapter.validateMediaBindings([{ ...node, data: { ...data, inputAssets: inputs } }]),
    { code: 'video_flf_missing_frames' });
  await assert.rejects(adapter.validateMediaBindings([{ ...node, data: { ...data, durationSec: 5 } }]),
    { name: 'ModelUnavailableError' });
  await assert.rejects(adapter.validateMediaBindings([{ ...node, data: { ...data, aspectRatio: '1:1' } }]),
    { name: 'NodeValidationError', message: /aspect ratio/ });
  await adapter.validateMediaBindings([{ ...node, data }]);
  await store.updateNode(project.id, canvas.id, node.id, { data: { model: '' } });
  await executor.runNode(project.id, canvas.id, node.id);
  assert.equal(submitted.length, 1);
  assert.equal(submitted[0].duration, 4);
});

async function plannedFrameCase(t: TestContext) {
  const fixture = await frameCase(t);
  const { service, adapter, project, canvas, store } = fixture;
  await service.upsertProvider({ id: channel.providerId, defaultVideoModel: model });
  await service.upsertProvider({ id: 'stills', kind: 'openai-compatible', baseUrl: 'https://stills.example/v1',
    apiKey: options.apiKey });
  t.mock.method(globalThis, 'fetch', async (url: string) => url.startsWith(channel.baseUrl)
    ? new Response(null, { status: 404 }) : Response.json({ data: [{ id: 'gpt-image-1' }] }));
  const generate = t.mock.method(adapter, 'generateImage', async () => { throw new Error('Upstream image dispatched'); });
  const ids = [project.id, canvas.id] as const;
  const { node: source } = await store.addNode(...ids, { type: 'image', data: {
    providerId: 'stills', model: 'gpt-image-1', prompt: 'Still', mode: 'text-to-image',
  } });
  return { ...fixture, ids, source, generate };
}

for (const explicit of [true, false]) {
  test('Runway preflight rejects non-frame modes before a paid upstream image with ' +
    (explicit ? 'an explicit model' : 'the channel default'), async t => {
    const { service, adapter, node, canvas, store, executor, ids, source, generate } = await plannedFrameCase(t);
    const data = { ...node.data, model: explicit ? model : '', mode: 'image-to-video', inputAssets: [] };
    await store.updateNode(...ids, node.id, { data });
    await store.connectNodes(...ids, { source: source.id, target: node.id, targetHandle: 'first_frame' });
    await assert.rejects(executor.runWorkflow(...ids, { all: true, concurrency: 1 }),
      { name: 'NodeValidationError', message: /first-last-frame/i });
    assert.equal(generate.mock.callCount(), 0);
    const models = await service.listModels({ providerId: channel.providerId });
    for (const mode of ['text-to-video', 'reference-to-video', 'image-to-video']) {
      assert.equal(validateCanvasNodeInputs(canvas, { ...node, data: { ...data, mode } }, { models })?.code,
        'video_flf_mode_required');
      await assert.rejects(adapter.validateMediaBindings([{ ...node, data: { ...data, mode } }]),
        { name: 'NodeValidationError', message: /first-last-frame/i });
    }
  });
}

test('invalid default frame specs never start a planned upstream image', async t => {
  const { node, store, executor, ids, source, generate } = await plannedFrameCase(t);
  const end = node.data.inputAssets![1];
  await store.updateNode(...ids, node.id, { data: { model: '', inputAssets: [end], durationSec: 5 } });
  await store.connectNodes(...ids, { source: source.id, target: node.id, targetHandle: 'first_frame' });
  const run = () => executor.runWorkflow(...ids, { all: true, concurrency: 1 });
  await assert.rejects(run(), { name: 'ModelUnavailableError', modelId: model });
  await store.updateNode(...ids, node.id, { data: { durationSec: 4, aspectRatio: '1:1' } });
  await assert.rejects(run(), { name: 'NodeValidationError', message: /aspect ratio/ });
  await store.updateNode(...ids, node.id, { data: { aspectRatio: '16:9', inputAssets: [{ ...end, role: 'reference' }] } });
  await assert.rejects(run(), { code: 'video_flf_missing_last_frame' });
  assert.equal(generate.mock.callCount(), 0);
});

for (const status of ['FAILED', 'CANCELLED']) {
  test('Runway regression: ' + status + ' releases the same submission key', async t => {
    const tasks = new Map();
    let posts = 0;
    t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
      if (init.method === 'POST') return Response.json({ id: 'job-' + ++posts });
      if (url.endsWith('/job-1')) return Response.json({ id: 'job-1', status });
      if (url.endsWith('/job-2')) return Response.json({ id: 'job-2', status: 'SUCCEEDED', output: ['https://cdn.example/out'] });
      return new Response(VALID_MP4_BUFFER);
    });
    const run = () => generateCompatibleVideo({ ...options, idempotencyKey: 'retry' }, tasks);
    await assert.rejects(run(), /generation failed/);
    assert.equal((await run()).predictionId, 'job-2');
    assert.equal(posts, 2);
  });
}

test('Runway regression: restart resumes the accepted job and refreshes an interrupted download without POST', async t => {
  const { service, project, canvas, node, executor, store } = await frameCase(t);
  const { providerId, baseUrl } = channel;
  await service.upsertProvider({ id: providerId, baseUrl: 'HTTPS://API.DEV.RUNWAYML.COM:443/v1/', apiKey: options.apiKey });
  const controller = new AbortController();
  const calls: string[] = [];
  const responses = [
    Response.json({ id: 'clip' }), Response.json({ id: 'clip', status: 'RUNNING' }),
    Response.json({ id: 'clip', status: 'SUCCEEDED', output: ['https://cdn.example/old'] }), new Response(null, { status: 503 }),
    Response.json({ id: 'clip', status: 'SUCCEEDED', output: ['https://cdn.example/new'] }), new Response(VALID_MP4_BUFFER),
  ];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push((init.method ?? 'GET') + ' ' + url);
    if (init.method === 'POST') controller.abort();
    const headers = new Headers(init.headers);
    assert.equal(headers.get('X-Runway-Version'), url.startsWith(baseUrl) ? '2024-11-06' : null);
    assert.equal(headers.has('Authorization'), url.startsWith(baseUrl));
    return responses.shift()!;
  });
  await assert.rejects(executor.runNode(project.id, canvas.id, node.id, { signal: controller.signal }));
  const current = async () => (await store.getProject(project.id)).videoOrders?.[0];
  const order = await current();
  assert.ok(order, 'Runway acceptance must survive cancellation');
  assert.deepEqual(order.compatible, { providerId, protocol: 'runway-video' });
  assert.equal(order.status, 'pending');
  assert.equal(order.taskId, 'clip');
  const recover = () => new WorkflowExecutor(new ProjectStore(path.dirname(service.configPath)),
    createWorkflowProviderAdapter(new ProviderService(service.configPath))).recoverVideoOrder(project.id, order.id);
  await service.upsertProvider({ id: providerId, apiKey: 'changed' });
  await assert.rejects(recover(), { name: 'VideoRecoveryAccessError' });
  assert.equal(calls.length, 1);
  await service.upsertProvider({ id: providerId, apiKey: options.apiKey, baseUrl });
  assert.equal((await recover()).status, 'pending');
  await assert.rejects(recover(), /download failed .*503/);
  assert.equal((await current())?.status, 'succeeded');
  assert.doesNotMatch(JSON.stringify(await current()), /cdn\.example|fixture/);
  assert.equal((await recover()).status, 'saved');
  assert.equal((await recover()).status, 'saved');
  assert.equal((await store.getCanvas(project.id, canvas.id)).nodes[0].data.takeHistory?.length, 1);
  const lookup = 'GET ' + baseUrl + 'tasks/clip';
  assert.deepEqual(calls, ['POST ' + baseUrl + 'image_to_video', lookup, lookup, 'GET https://cdn.example/old', lookup, 'GET https://cdn.example/new']);
});

test('Runway regression: a batch saves the first take before the second lookup fails', async t => {
  const { store, project, canvas, node, executor } = await frameCase(t);
  await store.updateNode(project.id, canvas.id, node.id, { data: { batchCount: 2 } });
  let posts = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (init.method === 'POST') return Response.json({ id: 'job-' + ++posts });
    if (url.endsWith('/job-1')) return Response.json({ id: 'job-1', status: 'SUCCEEDED', output: ['https://cdn.example/one'] });
    if (url.endsWith('/job-2')) throw new Error('interrupted lookup');
    return new Response(VALID_MP4_BUFFER);
  });
  await assert.rejects(executor.runNode(project.id, canvas.id, node.id), /interrupted lookup/);
  const orders = (await store.getProject(project.id)).videoOrders;
  assert.deepEqual(orders?.map(o => [o.taskId, o.status]), [['job-1', 'saved'], ['job-2', 'pending']]);
  assert.equal((await store.getCanvas(project.id, canvas.id)).nodes[0].data.takeHistory?.length, 1);
});

for (const pinned of [true, false]) {
  test('Runway regression: empty catalog resolves ' + (pinned ? 'a prefixed default' : 'a unique bare ID'), async t => {
    const { service, node } = await frameCase(t);
    await service.upsertProvider({ id: channel.providerId, defaultVideoModel: '  ' + channel.providerId + '/' + model + '  ' });
    const providers = await service.listProviders();
    const data = { ...node.data, providerId: pinned ? channel.providerId : undefined, model: pinned ? '' : model };
    const result = evaluateCanvasNodeAvailability({ node: { ...node, data }, models: [], providers, accountStatus: null,
      modelsLoaded: false, modelWarnings: [], forExecution: true, isZh: false });
    assert.equal(result.ready, true);
    assert.equal(result.videoSpec?.durationSec, 4);
    if (!pinned) {
      const other = { ...providers.find(p => p.id === channel.providerId)!, id: 'other', baseUrl: 'https://other.example/v1' };
      const specs = { [node.id]: { durationSec: 5, resolution: '720p' } };
      assert.deepEqual(videoSettingChanges([{ ...node, data }], specs, { models: [], providers: [...providers, other] }), []);
    }
  });
}

test('Runway regression: an unrelated compatible channel does not tighten default Atlas video specs', async t => {
  const { service, adapter, node } = await frameCase(t);
  const provider = { id: 'atlascloud', kind: 'atlascloud' as const, enabled: true, name: 'AtlasCloud', hasApiKey: true };
  const atlas = { ...descriptor, providerId: provider.id, providerKind: provider.kind, id: 'atlas-clip', compatible: undefined };
  t.mock.method(service, 'resolveModel', async () => ({ provider, model: atlas }));
  t.mock.method(service, 'listProviders', async () => [provider, {
    id: 'text', kind: 'openai-compatible', enabled: true, name: 'Text', baseUrl: 'https://text.example/v1',
  }]);
  const data = { ...node.data, providerId: undefined, model: '', durationSec: 5 };
  const contexts = new Map([[node.id, { mode, videoInputs: { image: 'first.png', lastImage: 'last.png', referenceImages: [] } }]]);
  await adapter.validateMediaBindings([{ ...node, data }], undefined, contexts);
  await assert.rejects(adapter.validateMediaBindings([{ ...node, data: { ...data, model: atlas.id } }], undefined, contexts),
    { name: 'ModelUnavailableError' });
});
