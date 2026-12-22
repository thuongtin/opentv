import { lookupVideoJob } from '../server/providers/video-lookup.ts';
import { submitVideoOnce, type VideoSubmissions } from '../server/providers/video-submission.ts';
import { evaluateCanvasNodeAvailability } from '../web/src/components/canvas/nodeModelAvailability.ts';
import { reconcileNodeParamsForModel } from '../shared/model-capabilities.ts';
import { estimateModelSeconds, getVideoAudioCapability } from '../shared/model-presentation.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { generateAgnesVideo } from '../server/providers/agnes-video.ts';
import { generateArkVideo, listCompatibleModels } from '../server/providers/compatible.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type RequestListener } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { resolveMediaBinaries } from '../server/media/ffmpeg.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { generateOpenAIVideo } from '../server/providers/compatible-video.ts';
import { createWorkflowProviderAdapter, ProviderService } from '../server/providers/store.ts';
import { makeValidPng } from './fixtures/media.ts';
import { WorkflowExecutor } from '../server/workflows/executor.ts';

const model = 'studio/image-motion';
const providerId = 'custom-studio';
const options = { baseUrl: 'https://studio.example/v1/', apiKey: 'mock-video-credential', model, prompt: 'Ocean waves' };
const mp4 = execFileSync((await resolveMediaBinaries()).ffmpeg!, [
  '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=s=64x64:d=1', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', '-',
]);

async function listen(t: TestContext, handler: RequestListener) {
  const server = createServer(handler);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const address = server.address();
  assert.ok(address && typeof address !== 'string');
  return 'http://127.0.0.1:' + address.port;
}

test('catalog to saved video runs one job and strips credentials on a signed cross-origin download', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'opentv-video-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let downloadAuth: string | undefined = 'not requested';
  const cdn = await listen(t, (req, res) => {
    downloadAuth = req.headers.authorization;
    res.writeHead(200, { 'Content-Type': 'video/mp4' }).end(mp4);
  });
  const calls: string[] = [];
  let body = '';
  let replayKey: string | string[] | undefined;
  const endpoint = await listen(t, async (req, res) => {
    if (req.headers.authorization !== 'Bearer ' + options.apiKey) return res.writeHead(401).end();
    if (req.url === '/v1/models') return res.end(JSON.stringify({ data: [{ id: model, type: 'video' }] }));
    calls.push(req.method + ' ' + req.url);
    if (req.method === 'POST') {
      replayKey = req.headers['idempotency-key'];
      for await (const chunk of req) body += chunk;
      return res.end(JSON.stringify({ id: 'job/1', status: 'queued' }));
    }
    if (req.url?.endsWith('/content')) return res.writeHead(302, { location: cdn + '/clip' }).end();
    res.end(JSON.stringify({ id: 'job/1', status: 'completed' }));
  });
  const service = new ProviderService(path.join(dir, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: endpoint + '/v1/', apiKey: options.apiKey });
  const store = new ProjectStore(dir);
  const { project, canvas } = await store.createProject({ name: 'Coast' });
  const { node } = await store.addNode(project.id, canvas.id, {
    type: 'video', data: { model, providerId, prompt: options.prompt, mode: 'text-to-video',
      aspectRatio: '9:16', durationSec: 5, resolution: '720p' },
  });
  const executor = new WorkflowExecutor(store, createWorkflowProviderAdapter(service));
  await executor.runNode(project.id, canvas.id, node.id, { requiredProviderId: providerId });
  assert.deepEqual(calls, ['POST /v1/videos', 'GET /v1/videos/job%2F1', 'GET /v1/videos/job%2F1/content']);
  assert.deepEqual(JSON.parse(body), { model, prompt: options.prompt, seconds: '5', size: '720x1280' });
  assert.ok(replayKey);
  assert.equal(downloadAuth, undefined);
  const saved = (await store.getCanvas(project.id, canvas.id)).nodes.find(entry => entry.id === node.id)!;
  assert.equal(saved.data.status, 'completed');
  const asset = saved.data.outputAssets![0];
  assert.equal(asset.kind, 'video');
  assert.deepEqual(await readFile(await store.resolveAssetAbsolutePath(project.id, asset.relativePath)), mp4);
});

test('completed submissions skip polling and validate the downloaded video', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return url.endsWith('/content') ? new Response('not a movie') : Response.json({ id: 'a', status: 'completed' });
  });
  await assert.rejects(generateOpenAIVideo(options), /invalid video/);
  assert.deepEqual(calls, [options.baseUrl + 'videos', options.baseUrl + 'videos/a/content']);
});

test('unsupported media and stale nodes never dispatch and cancellation stops polling', async t => {
  let requests = 0;
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async () => {
    requests++;
    return Response.json({ id: 'job', status: 'in_progress', progress: 24 });
  });
  await assert.rejects(generateOpenAIVideo({ ...options, video: 'clip' }), /text-to-video/);
  await assert.rejects(generateOpenAIVideo({ ...options, beforeDispatch: async () => { throw new Error('stale'); } }), /stale/);
  const progress: number[] = [];
  await assert.rejects(generateOpenAIVideo({
    ...options, signal: controller.signal, onProgressUpdate: value => { progress.push(value); controller.abort(); },
  }), { name: 'AbortError' });
  assert.deepEqual(progress, [24]);
  assert.equal(requests, 1);
});

test('failed and invalid jobs stop without resubmission or leaking credentials', async t => {
  const message = options.apiKey + ' https://studio.example/error?token=secret';
  const replies = [
    Response.json({ error: { message } }, { status: 400 }),
    Response.json({ id: 'a', status: 'failed', error: { message } }),
    new Response(message),
    Response.json({ id: '..', status: 'queued' }),
    Response.json({ id: 'a', status: 'unknown' }),
  ];
  t.mock.method(globalThis, 'fetch', async () => replies.shift());
  let rejected = 0, terminal = 0;
  for (const expected of [/HTTP 400/, /video failed/, /Invalid compatible video response/, /invalid video job ID/, /Unknown/]) {
    await assert.rejects(generateOpenAIVideo({ ...options, onDispatchRejected: () => rejected++,
      onTerminalError: () => terminal++ }), (error: Error) => {
      assert.match(error.message, expected);
      assert.doesNotMatch(error.message, /mock-video-credential|secret/);
      return true;
    });
  }
  assert.equal(rejected, 1);
  assert.equal(terminal, 1);
});

test('video nodes keep the first frame and ordered reference images distinct', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'opentv-video-inputs-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: options.baseUrl, apiKey: options.apiKey });
  const forms: FormData[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return Response.json({ data: [
      { id: model, type: 'video', capabilities: { first_frame: true, max_reference_images: 2 } },
      { id: 'plain', type: 'video' },
    ] });
    if (url.endsWith('/content')) return new Response(mp4);
    assert.equal(url, options.baseUrl + 'videos');
    assert.equal(new Headers(init.headers).has('content-type'), false);
    const req = new Request(url, init);
    forms.push(await req.formData());
    return Response.json({ id: 'movie-' + forms.length, status: 'completed' });
  });
  const store = new ProjectStore(root);
  const { project, canvas } = await store.createProject({ name: 'Input modes' });
  const executor = new WorkflowExecutor(store, createWorkflowProviderAdapter(service));
  const frames = [makeValidPng(10, 20, 30), makeValidPng(40, 50, 60)];
  for (const mode of ['image-to-video', 'reference-to-video']) {
    const first = mode === 'image-to-video';
    const images = first ? frames.slice(0, 1) : frames;
    const inputAssets = await Promise.all(images.map((buffer, i) => store.saveAssetBuffer(project.id, {
      buffer, filename: `private-name-${i}.png`, kind: 'image', role: first ? 'first_frame' : 'reference',
    })));
    const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: {
      providerId, model, mode, inputAssets, prompt: 'Clouds', aspectRatio: '16:9', durationSec: 5, resolution: '720p',
    } });
    await executor.runNode(project.id, canvas.id, node.id);
    const form = forms.at(-1)!;
    assert.equal(form.get('seconds'), '5');
    assert.equal(form.get('size'), '1280x720');
    assert.equal(form.has(first ? 'reference_images' : 'input_reference'), false);
    const parts = form.getAll(first ? 'input_reference' : 'reference_images');
    assert.equal(parts.length, images.length);
    for (const [index, part] of parts.entries()) {
      assert.ok(part instanceof File);
      assert.equal(part.type, 'image/png');
      assert.doesNotMatch(part.name, /private-name/);
      assert.deepEqual(Buffer.from(await part.arrayBuffer()), images[index]);
    }
  }
  const params = { providerId, model, prompt: 'Ocean' };
  await assert.rejects(service.generateVideo({ ...params, model: 'plain', image: frames[0] }), /does not support/);
  await assert.rejects(service.generateVideo({ ...params, mode: 'image-to-video', image: frames[0],
    referenceImages: frames }), /Check video inputs/);
  await assert.rejects(service.generateVideo({ ...params, mode: 'reference-to-video',
    referenceImages: [...frames, frames[0]] }), /at most 2/);
  await assert.rejects(service.generateVideo({ ...params, mode: 'reference-to-video' }), /Check video inputs/);
  assert.equal(forms.length, 2);
});

test('saved manual video overrides work in the model picker with an ID-only catalog', async t => {
  const baseUrl = await listen(t, (_req, res) => {
    res.end(JSON.stringify({ data: [{ id: 'my-video-id' }, { id: 'still' }] }));
  });
  // The earlier README example had no categories or supportedModes.
  const customModels = JSON.parse(`[
    {"id":"my-video-id","name":"My Video","displayName":"My Video","modality":"video"},
    {"id":"still","name":"Still","displayName":"Still","modality":"video","supportedModes":["image-to-video"]},
    {"id":"manual","name":"Manual","displayName":"Manual","modality":"video","categories":["REFERENCE-TO-VIDEO"]}
  ]`);
  const models = await listCompatibleModels({ providerId, baseUrl, customModels, preview: true });
  const video = models.find(m => m.id === 'my-video-id')!;
  assert.equal(estimateModelSeconds(video), 60);
  assert.deepEqual(video.categories, ['TEXT-TO-VIDEO']);
  assert.deepEqual(video.supportedModes, ['text-to-video']);
  assert.deepEqual(models.find(m => m.id === 'still')?.categories, ['IMAGE-TO-VIDEO']);
  assert.deepEqual(models.find(m => m.id === 'manual')?.supportedModes, ['reference-to-video']);
});

test('a lost submission response blocks reuse, and an accepted job resumes at GET', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'video-submission-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: options.baseUrl, apiKey: options.apiKey });
  const calls: string[] = [];
  let posts = 0;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return Response.json({ data: [{ id: model, modality: 'video' }] });
    calls.push((init.method ?? 'GET') + ' ' + url.slice(options.baseUrl.length));
    if (init.method === 'POST') {
      if (++posts === 1) throw new TypeError('socket closed');
      if (posts === 2) return new Response(null, { status: 403 });
      return Response.json({ id: 'one', status: 'queued' });
    }
    if (url.endsWith('/content')) return new Response(mp4);
    if (calls.length === 4) throw new Error('poll interrupted');
    return Response.json({ id: 'one', status: 'completed' });
  });
  const request = { model, providerId, prompt: 'Rain', idempotencyKey: 'lost' };
  await assert.rejects(service.generateVideo(request), /socket closed/);
  await assert.rejects(service.generateVideo(request), /outcome unknown/);
  await assert.rejects(service.generateVideo({ ...request, prompt: 'Sun' }), /outcome unknown/);
  assert.equal(posts, 1);
  const accepted = { ...request, idempotencyKey: 'accepted' };
  await assert.rejects(service.generateVideo(accepted), /HTTP 403/);
  await assert.rejects(service.generateVideo(accepted), /poll interrupted/);
  await assert.rejects(service.generateVideo({ ...accepted, prompt: 'Sun' }), /different request/);
  assert.equal((await service.generateVideo(accepted)).predictionId, 'one');
  assert.deepEqual(calls, ['POST videos', 'POST videos', 'POST videos', 'GET videos/one', 'GET videos/one', 'GET videos/one/content']);
});

test('image-only overrides cannot dispatch text jobs and a keyless duplicate cannot own the route', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'video-route-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  let posts = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (init.method === 'POST') posts++;
    return Response.json({ data: [{ id: model, type: 'video' }, { id: 'chat', type: 'text' }] });
  });
  await service.upsertProvider({ id: 'keyless', kind: 'openai-compatible', baseUrl: 'https://keyless.example/v1' });
  const [disabled, chat] = await service.listModels({ providerId: 'keyless' });
  assert.equal(disabled.available, false);
  assert.notEqual(chat.available, false);
  const custom = { ...disabled, capabilities: undefined, compatible: undefined, available: true, supportedModes: ['image-to-video'], categories: ['IMAGE-TO-VIDEO'] };
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: options.baseUrl, apiKey: options.apiKey, customModels: [custom] });
  assert.equal((await service.resolveModel(model, 'video')).provider.id, providerId);
  const store = new ProjectStore(root);
  const { project, canvas } = await store.createProject({ name: 'Coast' });
  const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: {
    providerId, model, mode: 'text-to-video', prompt: 'Ocean', durationSec: 5, aspectRatio: '16:9',
  } });
  const executor = new WorkflowExecutor(store, createWorkflowProviderAdapter(service));
  await assert.rejects(executor.runNode(project.id, canvas.id, node.id), /does not support/);
  assert.equal(posts, 0);
});

test('switching to a silent video model clears audio even when its name suggests a native toggle', async t => {
  const baseUrl = await listen(t, (_req, res) => res.end(JSON.stringify({ data: [{ id: 'veo-3', type: 'video', capabilities: { audio_output: false } }] })));
  const [clip] = await listCompatibleModels({ baseUrl, providerId, apiKey: options.apiKey, preview: true });
  assert.equal(getVideoAudioCapability(clip), 'unsupported');
  const settings = { generateAudio: true, mode: 'text-to-video' };
  assert.equal(reconcileNodeParamsForModel('video', settings, clip).generateAudio, false);
  assert.equal(reconcileNodeParamsForModel('video', settings, { ...clip, supportsAudioOutput: true }).generateAudio, undefined);
});

test('conflicting protocols, disabled entries and unsupported end frames never submit', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'video-protocol-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  const submitted: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (init.method === 'POST') submitted.push(url);
    return Response.json({ data: [
      { id: model, type: 'video', protocol: 'agnes-video' }, { id: 'off', type: 'video', available: false },
      { id: 'frame', type: 'image-to-video', capabilities: { first_last_frame: true } },
      { id: 'declared', type: 'video', capabilities: { input_reference: false, supported_modes: ['image-to-video'] } },
      { id: 'native', type: 'video', protocol: 'ark-video' },
    ] });
  });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: options.baseUrl, apiKey: options.apiKey });
  const rows = await service.listModels({ providerId, refresh: true });
  assert.deepEqual(rows.map(m => m.available !== false), [false, false, true, false, false]);
  assert.deepEqual(rows[2].supportedModes, ['image-to-video']);
  const request = { providerId, prompt: 'Ocean' };
  for (const row of rows) await assert.rejects(service.generateVideo({ ...request, model: row.id }));
  const frame = makeValidPng(1, 2, 3);
  await assert.rejects(service.generateVideo({ ...request, model: 'frame', mode: 'first-last-frame', image: frame, lastImage: frame }));
  assert.deepEqual(submitted, []);
});

test('a manual compatible resolution default reaches both POST and take history', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'video-default-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  let size: string | undefined;
  const baseUrl = await listen(t, async (req, res) => {
    if (req.url === '/models') return res.end(JSON.stringify({ data: [{ id: model }] }));
    if (req.url === '/videos/clip/content') return res.end(mp4);
    let body = '';
    for await (const chunk of req) body += chunk;
    size = JSON.parse(body).size;
    res.end(JSON.stringify({ id: 'clip', status: 'completed' }));
  });
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl, apiKey: options.apiKey,
    customModels: [{ id: model, name: model, displayName: model, modality: 'video', providerId, providerKind: 'openai-compatible',
      categories: ['TEXT-TO-VIDEO'], costTier: 'standard', capabilities: { defaultResolution: '1080p', resolutions: ['1080p'] } }] });
  const store = new ProjectStore(root);
  const { project, canvas } = await store.createProject({ name: 'Coast' });
  const { node } = await store.addNode(project.id, canvas.id, { type: 'video', data: {
    providerId, model, mode: 'text-to-video', prompt: 'Ocean', durationSec: 5, aspectRatio: '16:9',
  } });
  const executor = new WorkflowExecutor(store, createWorkflowProviderAdapter(service));
  const availability = evaluateCanvasNodeAvailability({
    node, models: await service.listModels({ providerId }), providers: await service.listProviders(),
    accountStatus: null, modelsLoaded: true, modelWarnings: [], forExecution: true, isZh: false,
  });
  assert.ok(availability.ready && availability.videoSpec);
  assert.deepEqual(availability.videoSpec, { durationSec: 5, resolution: '1080p' });
  await executor.runNode(project.id, canvas.id, node.id, {
    requiredProviderId: providerId, expectedVideoSpecs: { [node.id]: availability.videoSpec },
  });
  assert.equal(size, '1920x1080');
  const saved = (await store.getCanvas(project.id, canvas.id)).nodes.find(n => n.id === node.id)!;
  assert.equal(saved.data.resolution, '1080p');
  assert.equal(saved.data.takeHistory?.at(-1)?.resolution, '1080p');
});

test('a keyless video is disabled in canvas preflight even on a keyless-ready text channel', async t => {
  const baseUrl = await listen(t, (_req, res) => res.end(JSON.stringify({ data: [{ id: model, type: 'video' }] })));
  const models = await listCompatibleModels({ providerId, baseUrl, preview: true });
  const result = evaluateCanvasNodeAvailability({
    node: { id: 'clip', type: 'video', position: { x: 0, y: 0 }, data: {
      nodeType: 'video', label: 'Clip', title: 'Clip', status: 'idle', model, providerId, mode: 'text-to-video',
    } },
    models, providers: [{ id: providerId, name: 'Studio', kind: 'openai-compatible', baseUrl, enabled: true, hasApiKey: false }],
    accountStatus: null, modelsLoaded: true, modelWarnings: [], forExecution: true, isZh: false,
  });
  assert.ok(!result.ready);
  assert.equal(result.kind, 'model_disabled');
});

test('an offline keyless catalog cannot block an unbound keyed video route', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'offline-keyless-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(path.join(dir, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  const offline = 'https://offline.invalid/v1';
  const keyed = 'https://keyed.invalid/v1';
  await service.upsertProvider({ id: 'local', kind: 'openai-compatible', baseUrl: offline });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: keyed, apiKey: options.apiKey });
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return url.startsWith(offline) ? new Response(null, { status: 503 }) : Response.json({ data: [{ id: model, type: 'video' }] });
  });
  assert.equal((await service.resolveModel(model, 'video')).provider.id, providerId);
  assert.ok(calls.includes(offline + '/models'));
  await service.upsertProvider({ id: 'local', apiKey: 'offline-test' });
  await assert.rejects(service.resolveModel(model, 'video'));
  assert.ok(calls.every(url => url.endsWith('/models')));
});

test('OpenAI video retries interrupted lookup bodies on the accepted ID without another POST', async t => {
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push((init.method ?? 'GET') + ' ' + url.slice(options.baseUrl.length));
    if (init.method === 'POST') return Response.json({ id: 'paid', status: 'queued' });
    if (url.endsWith('/content')) return new Response(mp4);
    if (calls.length === 2) return new Response(new ReadableStream({
      start(controller) { controller.error(new TypeError('terminated', { cause: new Error('socket closed') })); },
    }));
    return Response.json({ id: 'paid', status: 'completed' });
  });
  assert.equal((await generateOpenAIVideo(options)).predictionId, 'paid');
  assert.deepEqual(calls, ['POST videos', 'GET videos/paid', 'GET videos/paid', 'GET videos/paid/content']);
});

test('video status GETs back off on 408, 429, 5xx and network failures but stop on cancellation', async t => {
  let cancelled = 0;
  const statuses = [408, 429, 503];
  const controller = new AbortController();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    assert.equal(init.method ?? 'GET', 'GET');
    if (++calls === 1) throw new TypeError('fetch failed', { cause: new Error('reset') });
    const status = statuses.shift();
    return status ? new Response(new ReadableStream({ cancel() { cancelled++; } }), { status }) : Response.json({});
  });
  const lookup = () => lookupVideoJob(options.baseUrl + 'videos/paid', options.apiKey, controller.signal, 1, 500, async r => r.status);
  assert.equal(await lookup(), 200);
  assert.equal(cancelled, 3);
  controller.abort();
  await assert.rejects(lookup(), { name: 'AbortError' });
  assert.equal(calls, 5);
});

test('compatible downloads release error bodies and honor the declared size before buffering', async t => {
  let cancelled = 0;
  const replies = [new Response(new ReadableStream({ cancel() { cancelled++; } }), { status: 403 }),
    new Response(new ReadableStream({ cancel() { cancelled++; } }), { headers: { 'content-length': String(257 * 1024 * 1024) } })];
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    url.endsWith('/content') ? replies.shift()! : Response.json({ id: 'a', status: 'completed' }));
  await assert.rejects(generateOpenAIVideo(options), /download failed/);
  await assert.rejects(generateOpenAIVideo(options), /exceeds limit/);
  assert.equal(cancelled, 2);
});

test('a full submission history blocks new orders without evicting uncertain or accepted keys', async () => {
  const tasks: VideoSubmissions = new Map();
  let posts = 0;
  const run = (idempotencyKey: string) => submitVideoOnce(tasks, { ...options, idempotencyKey }, 'openai-videos', 'body', async () => {
    if (++posts === 1) throw new Error('interrupted');
    return 'paid';
  });
  await assert.rejects(run('lost'), /interrupted/);
  assert.equal(await run('saved'), 'paid');
  for (let i = tasks.size; i < 10_000; i++) tasks.set(String(i), { fingerprint: 'fixture' });
  await assert.rejects(run('new'), /history is full/);
  await assert.rejects(run('lost'), /outcome unknown/);
  assert.equal(await run('saved'), 'paid');
  assert.equal(posts, 2);
});

test('compatible video sends only declared audio switches and rejects malformed requests before ordering', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'compatible-audio-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(path.join(dir, 'config.json'));
  const bodies: Array<Record<string, unknown>> = [];
  const catalog = [
    { id: 'switch', capabilities: { audio_control: 'toggle', first_frame: true } },
    { id: 'fixed', capabilities: { audioControl: 'always-on' } },
    { id: 'silent', capabilities: { audio_control: 'toggle' } },
    { id: 'silent', capabilities: { audio_output: false } },
    { id: 'veo-3', capabilities: { audio_output: true } },
    { id: 'magi-2', capabilities: {} },
    { id: 'conflict', capabilities: { audio_control: 'always-on', audioControl: 'toggle' } },
  ].map(row => ({ ...row, type: 'video' }));
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return Response.json({ data: catalog });
    if (url.endsWith('/content')) return new Response(mp4);
    assert.equal(url, options.baseUrl + 'videos');
    bodies.push(init.body instanceof FormData ? Object.fromEntries(init.body.entries()) : JSON.parse(String(init.body)));
    return Response.json({ id: 'movie', status: 'completed' });
  });
  await service.upsertProvider({ id: providerId, kind: 'openai-compatible', baseUrl: options.baseUrl, apiKey: options.apiKey });
  const models = await service.listModels({ providerId });
  assert.deepEqual(models.map(getVideoAudioCapability), ['toggle', 'always-on', 'unsupported', 'unknown', 'unknown', 'unknown']);
  assert.deepEqual(models.map(m => m.supportsAudioOutput), [true, true, false, false, false, false]);
  assert.equal(reconcileNodeParamsForModel('video', { generateAudio: false }, models[1]).generateAudio, true);
  let dispatched = 0;
  const request = { providerId, prompt: 'Wave', beforeDispatch: async () => { dispatched++; } };
  for (const [id, generateAudio] of [['switch', true], ['switch', false], ['fixed', false], ['fixed', true],
    ['silent', false], ['silent', true], ['veo-3', false], ['veo-3', true], ['magi-2', undefined], ['conflict', true]] as const) {
    await service.generateVideo({ ...request, model: id, generateAudio });
    const body = bodies.at(-1)!;
    assert.equal(Object.hasOwn(body, 'generate_audio'), id === 'switch');
    if (id === 'switch') assert.equal(body.generate_audio, generateAudio);
  }
  await service.generateVideo({ ...request, model: 'switch', image: makeValidPng(1, 2, 3), generateAudio: false });
  assert.equal(bodies.at(-1)!.generate_audio, 'false');
  await assert.rejects(service.generateVideo({ ...request, model: 'switch', generateAudio: 'false' as never }), /boolean/);
  assert.equal(dispatched, 11);
  assert.equal(bodies.length, 11);
});

test('a 200 response with no job ID reports sanitized terminal details and stops the queue', async t => {
  const replies = [
    { error: { code: 'ModelNotOpen', message: 'Denied ' + options.apiKey + ' https://studio.example/error?private' } },
    { status: 'failed', message: 'Task rejected' },
  ];
  t.mock.method(globalThis, 'fetch', async () => Response.json(replies.shift()));
  for (const expected of [/Compatible video failed\. ModelNotOpen Denied/, /Compatible video failed\. Task rejected/]) {
    const terminal: unknown[] = [];
    await assert.rejects(generateOpenAIVideo({ ...options, onTerminalError: error => terminal.push(error) }), (error: Error) => {
      assert.match(error.message, expected);
      assert.doesNotMatch(error.message, /mock-video-credential|private/);
      assert.deepEqual(terminal, [error]);
      return true;
    });
  }
});

test('status redirects close their response without following the target or retrying the lookup', async t => {
  let calls = 0;
  let cancelled = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    if (++calls > 1) throw new Error('unexpected second lookup');
    if (init.redirect === 'error') throw new TypeError('fetch failed', { cause: new Error('unexpected redirect') });
    return new Response(new ReadableStream({ cancel() { cancelled++; } }), {
      status: 307, headers: { location: 'https://another.invalid' },
    });
  });
  await assert.rejects(lookupVideoJob('https://studio.invalid/videos/id', undefined, AbortSignal.timeout(1000), 1, 100, async () => 'ok'), /307/);
  assert.equal(calls, 1);
  assert.equal(cancelled, 1);
});

test('status lookups stop on certificate and protocol failures', async t => {
  const errors = [
    ...['CERT_HAS_EXPIRED', 'ERR_SSL_WRONG_VERSION_NUMBER', 'ERR_TLS_CERT_ALTNAME_INVALID']
      .map(code => Object.assign(new Error(), { code })),
    new Error('unexpected redirect'), new Error('bad port'),
  ];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async () => {
    const cause = errors[calls++];
    if (!cause) throw new Error('unexpected second lookup');
    throw new TypeError('fetch failed', { cause });
  });
  for (const cause of errors) {
    await assert.rejects(lookupVideoJob(options.baseUrl, undefined, AbortSignal.timeout(1000), 1, 100, async () => 'ok'),
      (error: unknown) => error instanceof TypeError && error.cause === cause);
  }
  assert.equal(calls, errors.length);
});

test('a concurrent submission waiter can cancel without stopping the original order', async () => {
  const tasks: VideoSubmissions = new Map();
  const order = Promise.withResolvers<string>();
  const controller = new AbortController();
  let posts = 0;
  const run = (signal?: AbortSignal) => submitVideoOnce(tasks, { ...options, idempotencyKey: 'pending', signal },
    'openai-videos', 'body', async () => { posts++; return order.promise; });
  const first = run();
  const second = run(controller.signal);
  await new Promise<void>(resolve => setImmediate(resolve));
  controller.abort();
  order.resolve('receipt');
  await assert.rejects(second, { name: 'AbortError' });
  assert.equal(await first, 'receipt');
  assert.equal(posts, 1);
});

test('all waiting callers learn of a definite submission rejection', async () => {
  const tasks: VideoSubmissions = new Map();
  const release = Promise.withResolvers<void>();
  const notices: number[] = [];
  let posts = 0;
  const run = (caller: number) => submitVideoOnce(tasks,
    { ...options, idempotencyKey: 'denied', onDispatchRejected: () => notices.push(caller) }, 'openai-videos', 'body',
    async rejected => { posts++; await release.promise; rejected(); throw new Error('denied'); });
  const pending = Promise.all([assert.rejects(run(1), /denied/), assert.rejects(run(2), /denied/)]);
  await new Promise<void>(resolve => setImmediate(resolve));
  release.resolve();
  await pending;
  assert.equal(posts, 1);
  assert.deepEqual(notices.sort(), [1, 2]);
});

test('a timed-out submission body reports TimeoutError and retains the unknown receipt', async t => {
  const originalTimeout = AbortSignal.timeout.bind(AbortSignal);
  t.mock.method(AbortSignal, 'timeout', (ms: number) => originalTimeout(ms === 60_000 ? 5 : ms));
  const tasks: VideoSubmissions = new Map();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    calls++;
    return new Response(new ReadableStream({
      start(controller) {
        const timer = setTimeout(() => controller.close(), 500);
        init.signal?.addEventListener('abort', () => { clearTimeout(timer); controller.error(new Error('body closed')); }, { once: true });
      },
    }));
  });
  const submit = () => generateOpenAIVideo({ ...options, idempotencyKey: 'timeout' }, tasks);
  await assert.rejects(submit(), { name: 'TimeoutError' });
  await assert.rejects(submit(), /outcome unknown/);
  assert.equal(calls, 1);
});

for (const [name, generate, baseUrl, modelId, timeoutMs] of [
  ['Agnes', generateAgnesVideo, 'https://api.agnes-ai.cn/v1', 'agnes-video-3.0-preview', 180_000],
  ['Ark', generateArkVideo, 'https://ark.cn-beijing.volces.com/api/v3', 'doubao-seedance-1-5-pro-251215', 60_000],
] as const) {
  test(name + ' preserves a submission body timeout and blocks a duplicate order', async t => {
    const deadline = new AbortController();
    const original = AbortSignal.timeout.bind(AbortSignal);
    t.mock.method(AbortSignal, 'timeout', (ms: number) => ms === timeoutMs ? deadline.signal : original(ms));
    let posts = 0;
    t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
      assert.equal(init.method, 'POST');
      posts++;
      return new Response(new ReadableStream({
        pull(controller) {
          deadline.abort(new DOMException('Request timed out', 'TimeoutError'));
          assert.ok(init.signal?.aborted);
          controller.error(new Error('body closed'));
        },
      }));
    });
    const tasks: VideoSubmissions = new Map();
    const [descriptor] = compatibleCatalog({ providerId, baseUrl }, readCompatibleCatalog([{ id: modelId, type: 'video' }]));
    const request = { ...options, baseUrl, model: modelId, descriptor, idempotencyKey: 'order' };
    const submit = () => generate(request, tasks);
    await assert.rejects(submit(), { name: 'TimeoutError' });
    await assert.rejects(submit(), /outcome unknown/);
    assert.equal(posts, 1);
  });
}

test('video lookups retry only transient network codes and fully transient aggregates', async t => {
  const network = (code: string) => Object.assign(new Error(), { code });
  const transient = ['ECONNABORTED', 'EHOSTUNREACH', 'UND_ERR_CLOSED'].map(network);
  const failures: Error[] = [...transient, new AggregateError(transient)];
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_url: string, init: RequestInit) => {
    assert.equal(init.method ?? 'GET', 'GET');
    calls++;
    const cause = failures.shift();
    if (cause) throw new TypeError('fetch failed', { cause });
    return Response.json({});
  });
  const lookup = () => lookupVideoJob(options.baseUrl, undefined, AbortSignal.timeout(5000), 1, 1000, async r => r.status);
  assert.equal(await lookup(), 200);
  assert.equal(calls, 5);
  for (const cause of [new AggregateError([]), new AggregateError([...transient, network('CERT_HAS_EXPIRED')]),
    new AggregateError([null]), Object.assign(new AggregateError(transient), { code: 'ERR_SSL_WRONG_VERSION_NUMBER' })]) {
    failures.push(cause);
    await assert.rejects(lookup(), (error: unknown) => error instanceof TypeError && error.cause === cause);
  }
  assert.equal(calls, 9);
});
