import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createWorkflowProviderAdapter, ProviderService } from '../server/providers/store.ts';
import { runwayInput, runwayOrder } from '../server/providers/runway.ts';
import { runwayModel, runwayUrl } from '../shared/runway.ts';
import type { RunReview } from '../shared/run-review.ts';
import { createServer } from './fixtures/server.ts';
import { makeValidPng, VALID_MP4_BUFFER } from './fixtures/media.ts';

const image = makeValidPng(60, 112, 210, 480, 320);
const result = makeValidPng(60, 112, 210, 960, 640);
const nodeData = { model: runwayModel.id, providerId: runwayModel.providerId, mode: 'upscale', outscale: 2 };
const output = 'https://cdn.example.org/output.png?signature=private';
const channel = { id: runwayModel.providerId, enabled: true, apiKey: 'offline', name: 'Runway Studio' };

async function fixture(t: TestContext) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'otv-upscale-'));
  t.after(() => rm(home, { force: true, recursive: true, maxRetries: 3 }));
  const env = t.mock.property(process, 'env');
  env.env = { PATH: env.env.PATH, SystemRoot: env.env.SystemRoot, NODE_TEST_CONTEXT: env.env.NODE_TEST_CONTEXT,
    TMPDIR: os.tmpdir(), HOME: home, USERPROFILE: home, AMR_HOME: path.join(home, '.amr'),
    OPENTV_HOME: home, OPENTV_TELEMETRY: '0', OPENTV_PRISM_ENV: 'off' };
  const configPath = path.join(home, 'config.json');
  const service = new ProviderService(configPath);
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: 'atlascloud', enabled: false });
  const provider = await service.upsertProvider(channel);
  const file = path.join(home, 'in.png');
  await writeFile(file, image);
  const { review, source } = await runwayInput(provider, [file]);
  const events: string[] = [];
  const request = { ...nodeData, prompt: 'never send', referenceImages: [file],
    upscaleReview: { ...review, order: runwayOrder(['one'], source, 2) },
    beforeDispatch: async () => { events.push('check'); } };
  const calls: RequestInit[] = [];
  let failure: 'submit' | 'poll' | 'download' | undefined;
  let status = 500;
  t.mock.method(globalThis, 'fetch', async (input: string, init: RequestInit) => {
    const url = String(input);
    const phase = url === output ? 'download' : url === runwayUrl + '/image_upscale' ? 'submit'
      : url === runwayUrl + '/tasks/task-1' ? 'poll' : 'unexpected';
    events.push(phase);
    calls.push(init);
    if (failure === phase) {
      if (!status) throw new Error('timeout ' + output);
      return new Response(output, { status });
    }
    if (phase === 'submit') return Response.json({ id: 'task-1' });
    if (phase === 'poll') return Response.json({ id: 'task-1', status: 'SUCCEEDED', output: [output] });
    if (phase === 'download') return new Response(new Uint8Array(result));
    throw new Error('Unexpected fetch');
  });
  return { home, configPath, service, file, request, events, calls, provider,
    fail: (phase?: typeof failure, code = 500) => { failure = phase; status = code; } };
}

test('Runway only sends one unchanged data URI and the selected scale, then reads the task without sharing credentials with the CDN', async t => {
  const { service, request, events, calls } = await fixture(t);
  const response = await service.generateImage(request);
  assert.deepEqual(events, ['check', 'submit', 'poll', 'download']);
  assert.deepEqual(calls.map(c => c.method ?? 'GET'), ['POST', 'GET', 'GET']);
  for (const call of calls.slice(0, 2)) {
    assert.equal(call.redirect, 'error');
    assert.equal(new Headers(call.headers).get('X-Runway-Version'), '2024-11-06');
    assert.ok(new Headers(call.headers).has('Authorization'));
  }
  assert.equal(calls[2].headers, undefined);
  assert.deepEqual(JSON.parse(String(calls[0].body)), {
    imageUri: 'data:image/png;base64,' + image.toString('base64'), model: 'magnific_precision_upscaler_v2', scaleFactor: 2,
  });
  assert.deepEqual(response.outputs, [{ buffer: result, mimeType: 'image/png' }]);
});

for (const phase of ['submit', 'poll', 'download'] as const) {
  for (const status of [404, 503, 307, 0]) {
    test('Runway ' + phase + ' failure ' + status + ' never resubmits, including after restart', async t => {
      const { service, request, events, fail, configPath } = await fixture(t);
      fail(phase, status);
      await assert.rejects(service.generateImage(request), error => { assert.doesNotMatch(String(error), /private/); return true; });
      fail();
      const restarted = new ProviderService(configPath);
      if (phase === 'submit') await assert.rejects(restarted.generateImage(request), /unconfirmed/);
      else await restarted.generateImage(request);
      assert.deepEqual(events.filter(e => e !== 'poll' && e !== 'download'), ['check', 'submit']);
      if (phase !== 'submit') assert.deepEqual(events.slice(-2), ['poll', 'download']);
    });
  }
}

test('Runway blocks changed bytes, invalid dimensions, unsupported scale, multiple inputs, stale provider and encoded overflow before dispatch', async t => {
  const { service, request, file, events, provider } = await fixture(t);
  for (const patch of [{ referenceImages: [] }, { referenceImages: [file, file] }, { referenceImages: [output] },
    { outscale: 3 }, { outscale: 4 }, { outscale: 16 }, { consistencyImagePaths: [file] }, { providerId: 'atlascloud' },
    { model: 'another' }, { upscaleReview: undefined }]) {
    await assert.rejects(service.generateImage({ ...request, ...patch }));
  }
  await writeFile(file, makeValidPng(61, 112, 210, 480, 320));
  await assert.rejects(service.generateImage(request), /Review/);
  await writeFile(file, makeValidPng());
  await assert.rejects(runwayInput(provider, [file]), /300/);
  await writeFile(file, Buffer.concat([image], 5 * 1024 * 1024 * 3 / 4));
  await assert.rejects(service.generateImage(request), /5 MiB/);
  await writeFile(file, image);
  await assert.rejects(service.upsertProvider({ ...channel, baseUrl: 'https://other.example/v1' }), /endpoint/);
  await service.upsertProvider({ ...channel, name: 'Other' });
  await assert.rejects(service.generateImage(request), /Review/);
  await service.upsertProvider({ ...channel, apiKey: '' });
  await assert.rejects(service.generateImage(request), /Runway/);
  assert.deepEqual(events, []);
});

test('Runway reserves one paid request across concurrent callers and releases a failed pre-dispatch check', async t => {
  const { service, request, events } = await fixture(t);
  await assert.rejects(service.generateImage({ ...request, beforeDispatch: async () => { throw new Error('stale'); } }), /stale/);
  const results = await Promise.allSettled([service.generateImage(request), service.generateImage(request)]);
  assert.ok(results.some(r => r.status === 'fulfilled'));
  assert.deepEqual(events.filter(e => e !== 'poll' && e !== 'download'), ['check', 'submit']);
});

async function studioFixture(t: TestContext) {
  const f = await fixture(t);
  const { home, configPath } = f;
  const studio = await createServer({ projectsDir: path.join(home, 'projects'), configPath,
    templatesPath: path.join(home, 'templates.json'), enableWatcher: false, writeRuntimeState: false });
  t.after(() => studio.close());
  const { store, app } = studio;
  const { project, canvas } = await store.createProject({ name: 'Studio' });
  const asset = await store.saveAssetBuffer(project.id, { filename: 'source.png', kind: 'image', buffer: image,
    source: 'uploaded', role: 'reference', mimeType: 'image/png' });
  const { node } = await store.addNode(project.id, canvas.id, { type: 'image',
    data: { ...nodeData, label: 'Magnific', inputAssets: [asset] } });
  const read = () => store.getCanvas(project.id, canvas.id);
  const post = (route: string, body: object) => app.request('/api/projects/' + project.id + '/canvases/' + canvas.id + '/' + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { ...f, studio, project, canvas, node, read, post, asset };
}

for (const all of [false, true]) {
  test('Runway review binds channel, dimensions and bytes before ' + (all ? 'workflow' : 'node') + ' execution', async t => {
    const { studio, read, post, node, events, project, asset } = await studioFixture(t);
    const scope = all ? { all } : { nodeIds: [node.id] };
    const expectedRevision = (await read()).revision;
    const route = all ? 'run?wait=1' : 'nodes/' + node.id + '/run?wait=1';
    const run = (signature?: string) => post(route, { ...(all ? scope : {}), expectedRevision,
      ...(signature ? { confirmation: { signature, selections: {} } } : {}) });
    const response = await post('run-review', { ...scope, expectedRevision });
    const review = await response.json() as RunReview;
    assert.equal(response.status, 200, JSON.stringify(review));
    const details = review.rows[0]?.upscale;
    assert.ok(details);
    assert.deepEqual([details.channel, details.host, details.scale, details.width, details.height],
      [channel.name, 'api.dev.runwayml.com', 2, 960, 640]);
    assert.doesNotMatch(JSON.stringify(review), /base64|offline/);
    assert.notEqual((await run()).status, 200);
    const original = await studio.store.resolveAssetAbsolutePath(project.id, asset.relativePath);
    await writeFile(original, makeValidPng(2, 3, 4, 480, 320));
    assert.notEqual((await run(review.signature)).status, 200);
    await writeFile(original, image);
    assert.deepEqual(events, []);
    const completed = await run(review.signature);
    assert.equal(completed.status, 200, await completed.text());
    assert.deepEqual(events, ['submit', 'poll', 'download']);
    assert.equal((await read()).nodes[0].data.outputAssets?.[0].width, 960);
  });
}

test('Runway is opt-in for Upscale and never a default for ordinary image generation', async () => {
  const { selectMediaModel } = await import('../shared/model-capabilities.ts');
  const { defaultModelChoices, modelDefaults } = await import('../web/src/platform/models.ts');
  const { resolveNodeModeSwitchPatch } = await import('../web/src/components/canvas/nodeModeSelection.ts');
  const providers = [{ ...channel, kind: 'runway' as const, hasApiKey: true }];
  const models = [runwayModel];
  assert.equal(modelDefaults(models, {}).image, undefined);
  assert.deepEqual(defaultModelChoices(models).image, []);
  assert.equal(selectMediaModel(models, providers, false, 'image', undefined, 'text-to-image'), undefined);
  const patch = resolveNodeModeSwitchPatch({ models, providers, modeId: 'upscale', accountStatus: null,
    nodeType: 'image', nodeData: { nodeType: 'image', status: 'idle', label: 'Image', mode: 'text-to-image' } });
  assert.equal(patch.model, runwayModel.id);
  assert.equal(patch.providerId, runwayModel.providerId);
});

test('Runway cancellation during an accepted task can only resume with a status read', async t => {
  const { service, request, events } = await fixture(t);
  const controller = new AbortController();
  const original = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (String(url).includes('/tasks/') && !controller.signal.aborted) return Response.json({ id: 'task-1', status: 'RUNNING' });
    return original(url, init);
  });
  await assert.rejects(service.generateImage({ ...request, signal: controller.signal, onProgress: () => controller.abort() }),
    { name: 'AbortError' });
  await service.generateImage(request);
  assert.deepEqual(events, ['check', 'submit', 'poll', 'download']);
});

for (const status of [400, 401, 402, 403, 422, 429]) {
  test('Runway releases a definite rejection only for a later run: ' + status, async t => {
    const { service, request, fail, events } = await fixture(t);
    fail('submit', status);
    await assert.rejects(service.generateImage(request));
    assert.deepEqual(events, ['check', 'submit']);
    fail();
    await service.generateImage(request);
    assert.deepEqual(events.slice(2), ['check', 'submit', 'poll', 'download']);
  });
}

for (const status of ['FAILED', 'CANCELED']) {
  test('Only a matching terminal ' + status + ' releases the Runway order', async t => {
    const { service, request, events } = await fixture(t);
    const original = globalThis.fetch;
    let id = 'other';
    t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) =>
      id && String(url).includes('/tasks/') ? Response.json({ id, status }) : original(url, init));
    await assert.rejects(service.generateImage(request));
    id = 'task-1';
    await assert.rejects(service.generateImage(request));
    assert.deepEqual(events, ['check', 'submit']);
    id = '';
    await service.generateImage(request);
    assert.deepEqual(events.slice(2), ['check', 'submit', 'poll', 'download']);
  });
}

test('Runway keeps separate receipts across key changes and resumes on switching back', async t => {
  const { service, request, file, events } = await fixture(t);
  await service.generateImage(request);
  for (const apiKey of ['second', channel.apiKey]) {
    const provider = await service.upsertProvider({ ...channel, apiKey });
    const { review } = await runwayInput(provider, [file]);
    await service.generateImage({ ...request, upscaleReview: { ...request.upscaleReview, ...review } });
  }
  assert.deepEqual(events, ['check', 'submit', 'poll', 'download', 'check', 'submit', 'poll', 'download', 'poll', 'download']);
});

test('Runway requires separate consent after an ambiguous POST and rejects stale consent', async t => {
  const { read, post, node, fail, events } = await studioFixture(t);
  const review = async () => {
    const expectedRevision = (await read()).revision;
    const response = await post('run-review', { expectedRevision, nodeIds: [node.id] });
    assert.equal(response.status, 200);
    const { signature, rows } = await response.json() as RunReview;
    return { signature, expectedRevision, retry: rows[0].upscale?.retry };
  };
  const run = ({ signature, expectedRevision }: Awaited<ReturnType<typeof review>>, retry?: string) =>
    post('nodes/' + node.id + '/run?wait=1', { expectedRevision, confirmation: {
      signature, selections: {}, retries: retry ? { [node.id]: retry } : {},
    } });
  fail('submit', 0);
  await run(await review());
  const second = await review();
  assert.ok(second.retry);
  assert.equal((await run(second)).status, 400);
  assert.deepEqual(events, ['submit']);
  await run(second, second.retry);
  const third = await review();
  assert.notEqual(second.retry, third.retry);
  assert.equal((await run(third, second.retry)).status, 400);
  assert.deepEqual(events, ['submit', 'submit']);
  fail();
  assert.equal((await run(third, third.retry)).status, 200);
});

test('Disabled or keyless Runway never takes over an available upscaler', async () => {
  const { selectMediaModel } = await import('../shared/model-capabilities.ts');
  for (const kind of ['fal', 'wavespeed', 'opendesign-account'] as const) {
    const model = { ...runwayModel, id: kind + '/upscale', providerKind: kind, providerId: kind };
    for (const enabled of [false, true]) {
      const providers = [{ id: runwayModel.providerId, kind: 'runway' as const, enabled, hasApiKey: !enabled },
        { id: kind, kind, enabled: true, hasApiKey: true }];
      for (const mode of ['upscale', ' Upscale ']) {
        assert.equal(selectMediaModel([runwayModel, model], providers, kind === 'opendesign-account', 'image', undefined, mode)?.id, model.id);
      }
    }
  }
});

for (const length of [undefined, '42']) {
  test('Runway cancels oversized streaming downloads with content-length ' + length, async t => {
    const { service, request } = await fixture(t);
    const original = globalThis.fetch;
    let canceled = false;
    const chunk = new Uint8Array(1024 * 1024);
    let count = 0;
    t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) => {
      if (String(url) !== output) return original(url, init);
      const body = new ReadableStream({
        pull(controller) { if (++count > 131) controller.close(); else controller.enqueue(chunk); },
        cancel() { canceled = true; },
      });
      return { ok: true, body, headers: new Headers(length ? { 'Content-Length': length } : {}),
        arrayBuffer: async () => { throw new Error('Unbounded download'); } };
    });
    await assert.rejects(service.generateImage(request), /retrieve/);
    assert.ok(canceled && count <= 130, JSON.stringify({ canceled, count }));
  });
}

test('Runway applies a separate two-minute deadline to the CDN request', async t => {
  const { service, request, calls } = await fixture(t);
  const timeout = AbortSignal.timeout;
  const deadline = new AbortController();
  t.mock.method(AbortSignal, 'timeout', (ms: number) => ms === 120_000 ? deadline.signal : timeout(ms));
  await service.generateImage(request);
  deadline.abort();
  assert.equal(calls[2].signal?.aborted, true);
  assert.equal(calls[1].signal?.aborted, false);
});

test('Missing Runway input returns a safe validation error before submission', async t => {
  const { studio, project, asset, read, post, home, events } = await studioFixture(t);
  await rm(await studio.store.resolveAssetAbsolutePath(project.id, asset.relativePath));
  const response = await post('run-review', { all: true, expectedRevision: (await read()).revision });
  const body = await response.text();
  assert.equal(body.includes(home) || body.includes('ENOENT'), false);
  assert.equal(response.status, 400);
  assert.match(body, /media_input_missing/);
  assert.deepEqual(events, []);
});

test('Runway localizes a trusted template image before reviewing its dimensions', async t => {
  const { studio, project, canvas, node, asset, post, read } = await studioFixture(t);
  const url = 'https://files.tapnow.media/source.png';
  const remote = { ...asset, relativePath: 'remote/source.png', url };
  const source = { ...node, id: 'source', data: { ...node.data, inputAssets: [], outputAssets: [remote] } };
  await studio.store.updateCanvas(project.id, canvas.id, { nodes: [source, { ...node, data: { ...node.data, inputAssets: [] } }],
    edges: [{ id: 'link', source: source.id, target: node.id }] });
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', (input: string) => {
    calls.push(String(input));
    return new Response(new Uint8Array(image), { headers: { 'Content-Type': 'image/png' } });
  });
  const response = await post('run-review', { nodeIds: [node.id], expectedRevision: (await read()).revision });
  assert.equal(response.status, 200);
  assert.equal((await response.json() as RunReview).rows[0].upscale?.width, 960);
  assert.deepEqual(calls, [url]);
});

test('Concurrent Runway callers serialize the pending dispatch and observe only complete task IDs', async t => {
  const { service, request, events } = await fixture(t);
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const first = service.generateImage({ ...request, beforeDispatch: async () => {
    started.resolve();
    await release.promise;
    await request.beforeDispatch();
  } });
  await started.promise;
  const second = service.generateImage(request);
  const done = Promise.allSettled([first, second]);
  setTimeout(release.resolve, 250);
  assert.deepEqual((await done).map(r => r.status), ['fulfilled', 'fulfilled']);
  assert.equal(events.filter(e => e === 'submit').length, 1);
});

test('Workflow review reuses a verified Runway take and never polls again', async t => {
  const { read, post, events, studio, project, canvas } = await studioFixture(t);
  const review = async () => (await (await post('run-review', { all: true, expectedRevision: (await read()).revision })).json()) as RunReview;
  const { signature } = await review();
  const response = await post('run?wait=1', { all: true, expectedRevision: (await read()).revision, confirmation: { signature, selections: {} } });
  assert.equal(response.status, 200);
  assert.equal((await review()).rows[0].state, 'reuse');
  const { findCuratedModel } = await import('../shared/model-presets.ts');
  const editor = findCuratedModel('google/nano-banana-3/edit')!;
  const { providers, store } = studio;
  t.mock.method(providers, 'listModelsWithWarnings', async () => ({ models: [runwayModel, editor], warnings: [] }));
  t.mock.method(providers, 'resolveModel', async () => ({ model: editor, provider: { id: 'atlascloud', kind: 'atlascloud', enabled: true } }));
  const generate = t.mock.method(providers, 'generateImage', async (req: import('../server/providers/store.ts').ImageGenerationRequest) => {
    await req.beforeDispatch?.();
    return { modelId: editor.id, providerId: 'atlascloud', estimatedCostUsd: 0, outputs: [{ buffer: image, mimeType: 'image/png' }] };
  });
  const [first] = (await read()).nodes;
  const { node: downstream } = await store.addNode(project.id, canvas.id, { type: 'image',
    data: { model: editor.id, providerId: 'atlascloud', mode: 'image-to-image', prompt: 'edit', label: 'Edit' } });
  await store.updateCanvas(project.id, canvas.id, { edges: [{ id: 'input', source: first.id, target: downstream.id }] });
  const next = await review();
  assert.deepEqual(next.rows.map(row => row.state), ['reuse', 'run']);
  const completed = await post('run?wait=1', { all: true, expectedRevision: (await read()).revision,
    confirmation: { signature: next.signature, selections: {} } });
  assert.equal(completed.status, 200, await completed.text());
  assert.equal(generate.mock.callCount(), 1);
  assert.deepEqual((await read()).nodes[0].data.takeHistory, first.data.takeHistory);
  assert.deepEqual(events, ['submit', 'poll', 'download']);
});

test('Runway accepts aligned output for an odd source but rejects unrelated dimensions', async t => {
  const { file, provider, service, request } = await fixture(t);
  await writeFile(file, makeValidPng(12, 45, 78, 481, 321));
  const { review } = await runwayInput(provider, [file]);
  const changed = { ...request, upscaleReview: { ...request.upscaleReview, ...review } };
  await service.generateImage(changed);
  const original = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (url: string, init: RequestInit) =>
    String(url) === output ? new Response(new Uint8Array(image)) : original(url, init));
  await assert.rejects(service.generateImage(changed), /retrieve/);
});

test('Runway connection diagnostics preserve HTTP and TLS signals without the error payload', async t => {
  const { service } = await fixture(t);
  let tls = false;
  t.mock.method(globalThis, 'fetch', () => {
    if (tls) throw Object.assign(new Error(output), { code: 'CERT_HAS_EXPIRED' });
    return new Response(output, { status: 401 });
  });
  const auth = await service.testProvider(channel.id);
  assert.match(auth.message, /401/);
  tls = true;
  const certificate = await service.testProvider(channel.id);
  assert.equal(certificate.errorCode, 'tls_error');
  assert.doesNotMatch(JSON.stringify([auth, certificate]), /private|offline/);
});

test('Runway is identified in diagnostics and its built-in ID cannot change kind', async t => {
  const { service } = await fixture(t);
  assert.ok((await service.listProviderDiagnostics()).some(p => p.kind === 'runway'));
  await assert.rejects(service.upsertProvider({ ...channel, kind: 'openai-compatible' }), /Runway/);
});

test('Switching to Runway preserves a caller-selected scale', async () => {
  const { upscalePatch } = await import('../web/src/store/upscalePatch.ts');
  const node = { type: 'image', data: {} } as import('../shared/types.ts').CanvasNode;
  assert.equal(upscalePatch(node, { model: runwayModel.id, outscale: 4 }).outscale, 4);
});

test('Runway accepts coded axes for EXIF-rotated JPEGs and still reviews the display axes', async t => {
  const { file, provider, service, request } = await fixture(t);
  const { execFileSync } = await import('node:child_process');
  const { resolveMediaBinaries } = await import('../server/media/ffmpeg.ts');
  const { ffmpeg } = await resolveMediaBinaries();
  assert.ok(ffmpeg);
  const jpeg = execFileSync(ffmpeg, ['-loglevel', 'error', '-i', 'pipe:0', '-threads', '1', '-c:v', 'mjpeg', '-f', 'image2pipe', 'pipe:1'], { input: image });
  const exif = Buffer.from('ffe100224578696600004d4d002a00000008000101120003000000010006000000000000', 'hex');
  await writeFile(file, Buffer.concat([jpeg.subarray(0, 2), exif, jpeg.subarray(2)]));
  const { review } = await runwayInput(provider, [file]);
  assert.deepEqual([review.width, review.height], [640, 960]);
  await service.generateImage({ ...request, upscaleReview: { ...request.upscaleReview, ...review } });
});

test('Accepted Runway receipt survives a Windows sharing violation during atomic replacement', async t => {
  const { service, request, configPath, events } = await fixture(t);
  const { default: fs } = await import('node:fs/promises');
  const rename = fs.rename;
  let attempts = 0;
  t.mock.method(fs, 'rename', async (from: string, to: string) => {
    if (to.includes('runway-orders') && (await fs.readFile(from, 'utf8')) === 'task-1') {
      assert.match(await fs.readFile(to, 'utf8'), /^\?/);
      if (++attempts === 1) {
        t.mock.property(process, 'platform', 'win32');
        throw Object.assign(new Error('busy'), { code: 'EBUSY' });
      }
    }
    await rename(from, to);
  });
  await service.generateImage(request);
  assert.equal(attempts, 2);
  await new ProviderService(configPath).generateImage(request);
  assert.deepEqual(events, ['check', 'submit', 'poll', 'download', 'poll', 'download']);
});

test('Runway migrates existing accepted and uncertain receipts without another submission', async t => {
  const { service, request, home, events } = await fixture(t);
  const { mkdir, readdir } = await import('node:fs/promises');
  const dir = path.join(home, 'runway-orders');
  await mkdir(dir);
  const legacy = request.upscaleReview.order;
  await writeFile(path.join(dir, legacy), 'task-1');
  await service.generateImage(request);
  assert.ok(!(await readdir(dir)).includes(legacy));
  const order = 'e'.repeat(64);
  await writeFile(path.join(dir, order), '');
  await assert.rejects(service.generateImage({ ...request, upscaleReview: { ...request.upscaleReview, order } }), /unconfirmed/);
  assert.deepEqual(events, ['poll', 'download']);
});

test('An installed Runway compatible provider keeps its Veo binding, key and edit controls alongside Upscale', async t => {
  const { configPath, service } = await fixture(t);
  const legacy = { id: 'runway', kind: 'openai-compatible', name: 'Runway', enabled: true,
    baseUrl: runwayUrl, apiKey: 'legacy-fixture', customModels: [{ id: 'veo3.1' }] };
  await writeFile(configPath, JSON.stringify({ providers: [legacy, { id: 'opendesign-account', enabled: false },
    { id: 'atlascloud', enabled: false }] }));
  const providers = await service.listProviders();
  assert.equal(providers.find(p => p.id === legacy.id)?.kind, 'openai-compatible');
  const builtin = providers.find(p => p.kind === 'runway');
  assert.ok(builtin && !builtin.enabled && !builtin.hasApiKey);
  assert.notEqual(builtin.id, legacy.id);
  await service.upsertProvider(channel);
  await service.upsertProvider({ id: legacy.id, enabled: false });
  await service.upsertProvider({ id: legacy.id, enabled: true, apiKey: 'updated-fixture' });
  const requests: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/models')) return new Response(null, { status: 404 });
    requests.push(url);
    if (url === 'https://cdn.example.org/movie.mp4') return new Response(new Uint8Array(VALID_MP4_BUFFER));
    assert.equal(new Headers(init.headers).get('Authorization') === 'Bearer updated-fixture', true);
    if (url === runwayUrl + '/image_to_video') return Response.json({ id: 'veo' });
    if (url === runwayUrl + '/tasks/veo') return Response.json({ id: 'veo', status: 'SUCCEEDED', output: ['https://cdn.example.org/movie.mp4'] });
    throw new Error('Unexpected endpoint');
  });
  const selected = await service.resolveModel('veo3.1', 'video', legacy.id);
  assert.equal(selected.model.compatible?.protocol, 'runway-video');
  await service.generateVideo({ model: 'veo3.1', providerId: legacy.id, mode: 'first-last-frame', prompt: 'Ocean',
    duration: 8, resolution: '720p', aspectRatio: '9:16', image, lastImage: image, beforeDispatch: async () => {} });
  assert.deepEqual(requests, [runwayUrl + '/image_to_video', runwayUrl + '/tasks/veo', 'https://cdn.example.org/movie.mp4']);
  assert.equal(await service.deleteProvider(legacy.id), true);
  assert.equal((await service.listProviders()).find(p => p.id === builtin.id)?.hasApiKey, true);
  assert.equal((await service.upsertProvider({ ...legacy, createOnly: true, kind: 'openai-compatible', customModels: [] })).id, legacy.id);
});

test('Custom image nodes named Runway never require the built-in upscale review', async t => {
  const { node, canvas } = await studioFixture(t);
  const { reviewRow } = await import('../shared/run-review.ts');
  const { requireUpscaleReview } = await import('../server/workflows/execution-provider.ts');
  const custom = { ...node, data: { ...node.data, model: 'custom-editor', providerId: 'runway', mode: 'image-to-image' } };
  assert.equal(reviewRow(canvas, custom, [], new Set([node.id])).state, 'run');
  assert.doesNotThrow(() => requireUpscaleReview(custom, {}));
});

for (const phase of ['completed', 'poll', 'download'] as const) {
  test('Runway ' + phase + ' receipt defaults to lookup and permits one explicitly approved replacement', async t => {
    const { read, post, node, events, fail } = await studioFixture(t);
    const review = async () => {
      const expectedRevision = (await read()).revision;
      const response = await post('run-review', { expectedRevision, nodeIds: [node.id] });
      assert.equal(response.status, 200);
      const { signature, rows } = await response.json() as RunReview;
      return { signature, expectedRevision, detail: rows[0].upscale! };
    };
    const run = ({ signature, expectedRevision }: Awaited<ReturnType<typeof review>>, retry?: string) =>
      post('nodes/' + node.id + '/run?wait=1', { expectedRevision,
        confirmation: { signature, selections: {}, ...(retry && { retries: { [node.id]: retry } }) } });
    if (phase !== 'completed') fail(phase, 404);
    await run(await review());
    const previous = await review();
    assert.equal(previous.detail.resume, true);
    assert.ok(previous.detail.retry);
    assert.equal((await run(previous, 'stale')).status, 400);
    await run(previous);
    assert.equal(events.filter(e => e === 'submit').length, 1);
    assert.equal(events.filter(e => e === 'poll').length, 2);
    fail();
    const fresh = await review();
    assert.equal((await run(fresh, fresh.detail.retry)).status, 200);
    assert.equal(events.filter(e => e === 'submit').length, 2);
    const updated = await review();
    assert.notEqual(updated.detail.retry, fresh.detail.retry);
    assert.equal((await run(updated, fresh.detail.retry)).status, 400);
    assert.equal(events.filter(e => e === 'submit').length, 2);
  });
}

for (const firstFails of [true, false]) {
  test('Concurrent Runway dispatch guards are independent when the first check ' + (firstFails ? 'fails' : 'passes'), async t => {
    const { service, request, file, events } = await fixture(t);
    const adapter = createWorkflowProviderAdapter(service);
    const started = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const input = { ...request, imagePaths: [file] };
    const first = adapter.generateImage({ ...input, beforeDispatch: async () => {
      started.resolve();
      await release.promise;
      if (firstFails) throw new Error('first revision changed');
    } });
    await started.promise;
    let checks = 0;
    const second = adapter.generateImage({ ...input, beforeDispatch: async () => {
      checks++;
      if (!firstFails) throw new Error('second revision changed');
    } });
    const done = Promise.allSettled([first, second]);
    setTimeout(release.resolve, 400);
    assert.deepEqual((await done).map(result => result.status), firstFails ? ['rejected', 'fulfilled'] : ['fulfilled', 'rejected']);
    assert.equal(checks, 1);
    assert.deepEqual(events, ['submit', 'poll', 'download']);
  });
}

test('A stale retry cannot join a concurrent authorized Runway replacement', async t => {
  const { service, file, request, events, fail } = await fixture(t);
  fail('submit', 0);
  await assert.rejects(service.generateImage(request));
  fail();
  const review = await service.reviewRunway(['one'], file, request.model, request.providerId, 2);
  assert.ok(review.retry);
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  const first = service.generateImage({ ...request, upscaleReview: { ...review, confirmedRetry: review.retry }, beforeDispatch: async () => {
    started.resolve();
    await release.promise;
  } });
  await started.promise;
  const second = service.generateImage({ ...request, upscaleReview: { ...review, retry: 'wrong', confirmedRetry: 'wrong' } });
  const done = Promise.allSettled([first, second]);
  setTimeout(release.resolve, 400);
  assert.deepEqual((await done).map(r => r.status), ['fulfilled', 'rejected']);
  assert.equal(events.filter(e => e === 'submit').length, 2);
  assert.equal(events.filter(e => e === 'poll').length, 1);
});

for (const upstream of [true, false]) {
  test('Runway submits a repeated ' + (upstream ? 'upstream and local' : 'local') + ' reference exactly once', async t => {
    const { node, studio, project, canvas, asset, post, read, events, calls } = await studioFixture(t);
    const source = { ...node, id: 'source', data: { ...node.data, inputAssets: [], outputAssets: [asset] } };
    await studio.store.updateCanvas(project.id, canvas.id, upstream
      ? { nodes: [source, node], edges: [{ id: 'input', source: source.id, target: node.id }] }
      : { nodes: [{ ...node, data: { ...node.data, inputAssets: [asset, { ...asset, id: 'copy' }] } }] });
    const expectedRevision = (await read()).revision;
    const review = await post('run-review', { expectedRevision, nodeIds: [node.id] });
    assert.equal(review.status, 200);
    const { signature } = await review.json() as RunReview;
    const run = await post('nodes/' + node.id + '/run?wait=1', { expectedRevision, confirmation: { signature, selections: {} } });
    assert.equal(run.status, 200, await run.text());
    assert.deepEqual(events, ['submit', 'poll', 'download']);
    assert.equal(JSON.parse(String(calls[0].body)).imageUri, 'data:image/png;base64,' + image.toString('base64'));
  });
}

test('Canceling a Runway caller before POST leaves an independent caller free to submit', async t => {
  const { service, request, events } = await fixture(t);
  const controller = new AbortController();
  const started = Promise.withResolvers<void>();
  const canceled = Promise.withResolvers<void>();
  const first = service.generateImage({ ...request, signal: controller.signal, beforeDispatch: async () => {
    started.resolve();
    await canceled.promise;
    controller.signal.throwIfAborted();
  } });
  await started.promise;
  const second = service.generateImage(request);
  const done = Promise.allSettled([first, second]);
  setTimeout(() => { controller.abort(); canceled.resolve(); }, 400);
  assert.deepEqual((await done).map(r => r.status), ['rejected', 'fulfilled']);
  assert.deepEqual(events, ['check', 'submit', 'poll', 'download']);
});

test('A raw review cannot approve a resubmission and a live task revokes the expired lookup option', async t => {
  const { service, request, file, events, fail } = await fixture(t);
  const review = () => service.reviewRunway(['one'], file, request.model, request.providerId, 2);
  fail('poll', 404);
  await assert.rejects(service.generateImage(request));
  const expired = await review();
  assert.ok(expired.retry);
  const controller = new AbortController();
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, runwayUrl + '/tasks/task-1');
    return Response.json({ id: 'task-1', status: 'RUNNING' });
  });
  await assert.rejects(service.generateImage({ ...request, upscaleReview: expired, signal: controller.signal,
    onProgress: () => controller.abort() }), { name: 'AbortError' });
  assert.equal((await review()).retry, undefined);
  await assert.rejects(service.generateImage({ ...request, upscaleReview: { ...expired, confirmedRetry: expired.retry } }), /unconfirmed/);
  assert.deepEqual(events, ['check', 'submit', 'poll']);
});
