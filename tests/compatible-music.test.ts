import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { AgentRuntime } from '../server/agents/runtime.ts';
import { OPENTV_MCP_TOOL_MAP } from '../server/mcp/tools.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { WorkflowExecutor } from '../server/workflows/executor.ts';
import { NodeValidationError } from '../shared/node-validation.ts';
import { MissingProviderCredentialsError, ModelUnavailableError, ProviderService, createWorkflowProviderAdapter } from '../server/providers/store.ts';
import { compatibleCatalog, compatibleMusicEndpoint, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { bindNewNodeModel } from '../server/projects/account-models.ts';
import { modelDefaults } from '../web/src/platform/models.ts';
import { makeValidWav, VALID_MP3_BUFFER } from './fixtures/media.ts';

const baseUrl = 'https://gateway.example/tenant/v1';
const providerId = 'soundtrack';
const music = { id: 'music_v1', task: 'music', protocol: 'elevenlabs-music' };
const request = { providerId, model: music.id, prompt: 'soft piano', mode: 'text-to-music' };
const mp3 = () => new Response(new Uint8Array(VALID_MP3_BUFFER), { headers: { 'Content-Type': 'audio/mpeg' } });

async function setup(t: TestContext, rows: unknown[] = [music], respond = async () => mp3()) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-music-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, baseUrl: baseUrl + '/', apiKey: 'fixture' });
  const calls: { url: string; init: RequestInit }[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url === baseUrl + '/models') return Response.json({ data: rows });
    if (url === 'https://speech.example/v1/models') return Response.json({ data: [{ id: 'tts-1' }] });
    calls.push({ url: String(url), init });
    return respond();
  });
  return { root, service, calls };
}

test('music endpoints preserve gateway prefixes and reject unsupported URLs and catalog claims', () => {
  assert.equal(compatibleMusicEndpoint('https://gateway.example/tenant/'), baseUrl + '/music');
  assert.equal(compatibleMusicEndpoint('https://gateway.example'), 'https://gateway.example/v1/music');
  for (const url of ['file:///test', baseUrl + '?q=1', baseUrl + '#id', 'https://user@gateway.example']) {
    assert.equal(compatibleMusicEndpoint(url), undefined);
  }
  const rows = readCompatibleCatalog([
    { ...music, capabilities: { audio_output: false } }, { ...music, id: 'music_v2', task: 'speech' },
    { ...music, id: 'music_v2_5', supported_modes: ['text_to_music'] }, { ...music, id: 'tts-1' },
  ]);
  const models = compatibleCatalog({ providerId, baseUrl }, rows);
  assert.deepEqual(models.filter(m => m.available !== false).map(m => m.id), ['music_v2_5']);
  assert.ok(compatibleCatalog({ providerId: 'volcengine-ark', baseUrl }, rows).every(m => m.available === false));
});

test('compatible BGM submits one ElevenLabs request in milliseconds and returns a validated MP3', async t => {
  const { service, calls } = await setup(t);
  let dispatched = 0;
  const result = await createWorkflowProviderAdapter(service).generateAudio({
    ...request, mode: undefined, audioTrackKind: 'bgm', durationSec: 12.345,
    beforeDispatch: async () => { assert.equal(calls.length, 0); dispatched++; },
  });
  assert.equal(dispatched, 1);
  assert.equal(calls.length, 1);
  const [{ url, init }] = calls;
  assert.equal(url, baseUrl + '/music');
  assert.equal(init.method, 'POST');
  assert.equal(init.redirect, 'error');
  const headers = new Headers(init.headers);
  assert.equal(headers.get('xi-api-key'), 'fixture');
  assert.equal(headers.get('authorization'), null);
  assert.equal(headers.get('content-type'), 'application/json');
  assert.deepEqual(JSON.parse(String(init.body)), { prompt: request.prompt, model_id: music.id, music_length_ms: 12345 });
  assert.equal(result.providerId, providerId);
  assert.equal(result.outputs[0].mimeType, 'audio/mpeg');
  assert.deepEqual(result.outputs[0].buffer, VALID_MP3_BUFFER);
});

test('compatible music preserves optional length and both duration boundaries', async t => {
  const ids = ['music_v1', 'music_v2', 'music_v2_5'];
  const { root, service, calls } = await setup(t, ids.map(id => ({ ...music, id })));
  const saveToPath = path.join(root, 'track.mp3');
  for (const [index, duration] of [undefined, 3, 600].entries()) {
    await service.generateAudio({ ...request, model: ids[index], duration, saveToPath });
    assert.deepEqual(JSON.parse(String(calls[index].init.body)), {
      prompt: request.prompt, model_id: ids[index], ...(duration && { music_length_ms: duration * 1000 }),
    });
  }
  assert.deepEqual(await readFile(saveToPath), VALID_MP3_BUFFER);
});

test('BGM without a model preserves credential errors for unready compatible channels', async t => {
  const { service, calls } = await setup(t);
  for (const [channel, reason] of [
    [{ id: 'disabled', enabled: false, baseUrl }, /missing or disabled/],
    [{ id: 'new-api', enabled: true, baseUrl, apiKey: '' }, /API key is missing/],
    [{ id: 'no-endpoint', enabled: true, baseUrl: '' }, /missing a base URL/],
  ] as const) {
    await service.upsertProvider({ ...channel, defaultAudioModel: music.id });
    const bgm = { providerId: channel.id, prompt: request.prompt, audioTrackKind: 'bgm' as const };
    await assert.rejects(service.generateAudio(bgm), error =>
      error instanceof MissingProviderCredentialsError && reason.test(error.message));
  }
  assert.deepEqual(calls, []);
});

test('BGM preserves the specific reason when a music model is unavailable', async t => {
  const { service, calls } = await setup(t, [
    music, { ...music, id: 'music_v2', available: false }, { ...music, id: 'music_v2_5', task: 'speech' },
  ]);
  await service.upsertProvider({ id: providerId, apiKey: '', defaultAudioModel: music.id });
  for (const [model, reason] of [
    [music.id, 'Music generation requires an API key.'],
    ['music_v2', 'Disabled by the provider or model configuration.'],
    ['music_v2_5', 'This channel does not support music generation with this model.'],
  ] as const) {
    await assert.rejects(service.generateAudio({ ...request, model }), error =>
      error instanceof ModelUnavailableError && error.modelId === model && error.message.includes(reason));
  }
  assert.deepEqual(calls, []);
});

test('invalid music inputs, missing keys and cancellation fail before submission', async t => {
  const { service, calls } = await setup(t);
  let dispatched = 0;
  const beforeDispatch = async () => { dispatched++; };
  for (const patch of [
    ...[0, -1, NaN, Infinity, 2.9999, 600.0001].map(duration => ({ duration })),
    { prompt: '  ' }, { voice: 'alloy' }, { audioTrackKind: 'sfx' as const }, { mode: 'text-to-speech' },
    { mode: 'audio-to-music' }, { signal: AbortSignal.abort() },
  ]) {
    await assert.rejects(service.generateAudio({ ...request, ...patch, beforeDispatch }));
  }
  assert.equal(dispatched, 0);
  const controller = new AbortController();
  await assert.rejects(service.generateAudio({
    ...request, signal: controller.signal, beforeDispatch: async () => controller.abort(),
  }), { name: 'AbortError' });
  await service.upsertProvider({ id: providerId, apiKey: '' });
  assert.equal((await service.listModels({ providerId })).find(m => m.id === music.id)?.available, false);
  await assert.rejects(service.generateAudio({ ...request, beforeDispatch }), /Music generation requires an API key\./);
  assert.equal(dispatched, 0);
  assert.equal(calls.length, 0);
});

test('TTS, hints, conflicting or disabled declarations cannot authorize a music POST', async t => {
  const { service, calls } = await setup(t, [
    { id: 'tts-1' }, { id: music.id, task: 'music' }, { ...music, id: 'music_v2', available: false },
    { ...music, id: 'music_v2_5', supported_modes: ['text-to-speech'] }, { ...music, id: 'music_unknown' },
  ]);
  let dispatched = 0;
  for (const model of ['tts-1', music.id, 'music_v2', 'music_v2_5', 'music_unknown']) {
    await assert.rejects(service.generateAudio({ ...request, model, beforeDispatch: async () => { dispatched++; } }));
  }
  assert.equal(dispatched, 0);
  assert.equal(calls.length, 0);
});

test('compatible music rejects errors, non-MP3 or truncated bodies and never retries unknown submissions', async t => {
  const replies = [
    () => Response.json({ error: 'sensitive' }, { status: 403 }),
    () => new Response(null, { status: 202 }),
    () => Response.json({ success: true }),
    () => new Response(new Uint8Array(VALID_MP3_BUFFER), {
      headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(33 * 1024 * 1024) },
    }),
    ...[Buffer.alloc(0), Buffer.from('{"error":"sensitive"}'), Buffer.from('ID3'), VALID_MP3_BUFFER.subarray(0, 80), makeValidWav()].map(buffer =>
      () => new Response(new Uint8Array(buffer), { headers: { 'Content-Type': 'audio/mpeg' } })),
    () => { throw new DOMException('timeout', 'TimeoutError'); },
  ];
  const { root, service, calls } = await setup(t, [music], async () => replies.shift()!());
  const saveToPath = path.join(root, 'failed.mp3');
  const count = replies.length;
  for (let i = 1; i <= count; i++) {
    await assert.rejects(service.generateAudio({ ...request, saveToPath }), error => {
      assert.ok(error instanceof Error);
      assert.ok(!(error instanceof NodeValidationError));
      assert.doesNotMatch(error.message, /sensitive/);
      return true;
    });
    assert.equal(calls.length, i);
    assert.equal(calls[i - 1].url, baseUrl + '/music');
  }
  await assert.rejects(readFile(saveToPath), { code: 'ENOENT' });
});

test('manual music declarations honor model limits and never override a speech-only gateway', async t => {
  const { service, calls } = await setup(t, [
    { id: music.id }, { id: 'music_v2', task: 'speech' },
  ]);
  const customModels = [music.id, 'music_v2'].map(id => ({
    id, name: id, displayName: id, providerId, providerKind: 'openai-compatible' as const,
    modality: 'audio' as const, categories: ['TEXT-TO-MUSIC'], costTier: 'standard' as const,
    supportedModes: ['text-to-music'], capabilities: { durations: [9], maxTextLength: 10 },
    compatible: { source: 'manual', protocol: 'elevenlabs-music', declared: {
      protocol: 'elevenlabs-music', audioTask: 'music',
    } } as const,
  }));
  await service.upsertProvider({ id: providerId, customModels });
  const catalog = await service.listModels({ providerId });
  const first = catalog.find(model => model.id === music.id)!;
  const second = catalog.find(model => model.id === 'music_v2')!;
  assert.equal(first.compatible?.protocol, 'elevenlabs-music');
  assert.deepEqual(first.supportedModes, ['text-to-music']);
  assert.equal(second.available, false);
  await assert.rejects(service.generateAudio({ ...request, model: second.id }));
  await assert.rejects(service.generateAudio({ ...request, prompt: 'a long passage' }));
  await assert.rejects(service.generateAudio({ ...request, duration: 4 }));
  assert.equal(calls.length, 0);
  await service.generateAudio({ ...request, duration: 9 });
  assert.equal(calls.length, 1);
});

test('enabling music keeps existing implicit speech defaults and honors explicit music choices', async t => {
  const { service } = await setup(t, [music, { id: 'tts-1' }]);
  const catalog = await service.listModels({ providerId });
  assert.equal(modelDefaults(catalog, {}).audio, providerId + ':tts-1');
  assert.equal(modelDefaults(catalog, { audio: music.id }).audio, providerId + ':' + music.id);
});

const audioNode = {
  id: 'track', type: 'audio', position: { x: 0, y: 0 },
  data: { nodeType: 'audio', status: 'idle', label: 'Track' },
} as const;

test('a pinned BGM node requires its own model even when the channel defaults to music', async t => {
  const { service, calls } = await setup(t, [music, { id: 'tts-1' }, { id: 'eleven_text_to_sound_v3' }]);
  const adapter = createWorkflowProviderAdapter(service);
  const bgm = { providerId, audioTrackKind: 'bgm' as const };
  const node = { ...audioNode, data: { ...audioNode.data, ...bgm } };
  const sfx = { ...node, id: 'sfx', data: { ...node.data, audioTrackKind: 'sfx' as const } };
  for (const defaultAudioModel of [music.id, 'tts-1', 'eleven_text_to_sound_v3', 'missing', '']) {
    await service.upsertProvider({ id: providerId, defaultAudioModel });
    await assert.rejects(service.resolveModel(undefined, 'audio', providerId, undefined, bgm), ModelUnavailableError);
    await assert.rejects(service.resolveNodeModelBinding({ ...bgm, nodeType: 'audio' }), ModelUnavailableError);
    const patch = { ...bgm };
    await assert.rejects(bindNewNodeModel(service, 'audio', patch, {}), ModelUnavailableError);
    assert.deepEqual(patch, bgm);
    await assert.rejects(adapter.validateMediaBindings([sfx, node]), ModelUnavailableError);
    await assert.rejects(service.generateAudio({ ...bgm, requiredProviderId: providerId, prompt: request.prompt }), ModelUnavailableError);
  }
  const explicit = { ...bgm, model: music.id };
  await bindNewNodeModel(service, 'audio', explicit, {});
  assert.deepEqual(explicit, { ...bgm, model: music.id });
  await adapter.validateMediaBindings([{ ...node, data: { ...node.data, ...explicit } }]);
  assert.deepEqual(calls, []);
});

test('music cannot bind to a speech or effects track through catalog, graph or direct selection', async t => {
  const { service, calls } = await setup(t);
  await service.upsertProvider({ id: providerId, defaultAudioModel: music.id });
  const graphMedia = await service.mediaCatalog([{ providerId, model: music.id }]);
  for (const mode of ['text-to-speech', 'text-to-sfx']) {
    const binding = { providerId, model: music.id, nodeType: 'audio' as const, mode };
    assert.throws(() => graphMedia('audio', binding, mode), ModelUnavailableError);
    await assert.rejects(service.resolveNodeModelBinding({ ...binding, graphMedia }), ModelUnavailableError);
    await assert.rejects(service.resolveNodeModelBinding(binding), ModelUnavailableError);
    await assert.rejects(bindNewNodeModel(service, 'audio', { ...binding }, {}), ModelUnavailableError);
    await assert.rejects(service.generateAudio({ ...request, mode }), ModelUnavailableError);
  }
  await assert.rejects(bindNewNodeModel(service, 'audio', { providerId, audioTrackKind: 'voiceover' }, {}), ModelUnavailableError);
  assert.deepEqual(calls, []);
});

test('preflight rejects the same explicit music model reused for speech or effects', async t => {
  const { service, calls } = await setup(t);
  const adapter = createWorkflowProviderAdapter(service);
  const bgm = { ...audioNode, data: { ...audioNode.data, providerId, model: music.id, audioTrackKind: 'bgm' as const } };
  for (const audioTrackKind of ['voiceover', 'sfx'] as const) {
    const other = { ...bgm, id: audioTrackKind, data: { ...bgm.data, audioTrackKind } };
    await assert.rejects(adapter.validateMediaBindings([bgm, other]), ModelUnavailableError);
  }
  assert.deepEqual(calls, []);
});

test('music mode and audio track must agree before binding or preflight', async t => {
  const { service, calls } = await setup(t);
  const adapter = createWorkflowProviderAdapter(service);
  for (const [mode, audioTrackKind] of [
    ['text-to-speech', 'bgm'], ['text-to-sfx', 'bgm'], ['text-to-music', 'sfx'], ['bgm', 'voiceover'],
  ] as const) {
    const data = { ...audioNode.data, providerId, model: music.id, mode, audioTrackKind };
    await assert.rejects(adapter.validateMediaBindings([{ ...audioNode, data }]), ModelUnavailableError);
    await assert.rejects(bindNewNodeModel(service, 'audio', { ...data }, {}), ModelUnavailableError);
    await assert.rejects(service.generateAudio({ ...request, mode, audioTrackKind }), ModelUnavailableError);
  }
  assert.deepEqual(calls, []);
});

test('unbound audio cannot fall back to music or use a speech default for BGM', async t => {
  const { service, calls } = await setup(t, [music, { id: 'tts-1' }]);
  const adapter = createWorkflowProviderAdapter(service);
  let dispatched = 0;
  for (const [defaultAudioModel, audioTrackKind] of [
    ['tts-1', 'bgm'], [music.id, 'bgm'], [music.id, 'voiceover'], [music.id, 'sfx'], [music.id, undefined],
  ] as const) {
    await service.upsertProvider({ id: providerId, defaultAudioModel });
    const input = { audioTrackKind, prompt: request.prompt, beforeDispatch: async () => { dispatched++; } };
    await assert.rejects(service.resolveModel(undefined, 'audio', undefined, undefined, input), ModelUnavailableError);
    await assert.rejects(service.generateAudio(input), ModelUnavailableError);
    await assert.rejects(adapter.validateMediaBindings([{ ...audioNode, data: { ...audioNode.data, audioTrackKind } }]), ModelUnavailableError);
  }
  await service.upsertProvider({ id: providerId, defaultAudioModel: 'tts-1' });
  const speech = await service.resolveModel(undefined, 'audio', undefined, undefined, { mode: 'tts' });
  assert.equal(speech.model.id, 'tts-1');
  assert.equal(dispatched, 0);
  assert.deepEqual(calls, []);
});

test('gateway cancellation failures cannot replace the music response error', async t => {
  const { service, calls } = await setup(t, [music], async () => new Response(new ReadableStream({
    cancel() { throw new Error('private gateway diagnostics'); },
  }), { status: 502 }));
  await assert.rejects(service.generateAudio(request), /Music generation returned no MP3 file \(HTTP 502\)/);
  assert.equal(calls.length, 1);
});

async function setCuratedAliases(service: ProviderService) {
  const entries = await service.listModels({ modality: 'audio', providerId });
  const customModels = entries.filter(m => m.id === music.id || m.id === 'tts-1')
    .map(m => ({ ...m, aliases: [m.id === music.id ? 'minimax-music' : 'gemini-tts'] }));
  await service.upsertProvider({ id: providerId, customModels });
}

for (const tool of ['opentv_update_node', 'update_node'] as const) {
  test(tool + ' reconciles a model-only music update and rejects explicit track conflicts', async t => {
    const { root, service, calls } = await setup(t, [music, { ...music, id: 'music_v2' }, { id: 'tts-1' }, { id: 'music_v2_5' }]);
    t.mock.property(process, 'env', {
      HOME: root, USERPROFILE: root, AMR_HOME: path.join(root, '.amr'), OPENTV_PI_AGENT: '0', OPENTV_TELEMETRY: '0',
    });
    const projectStore = new ProjectStore(root);
    const { project, canvas } = await projectStore.createProject({ name: 'Soundtrack' });
    const deps = { projectStore, providers: service, executor: new WorkflowExecutor(projectStore, createWorkflowProviderAdapter(service)) };
    const runtime = new AgentRuntime(deps);
    const session = await runtime.createSession(project.id);
    const { node } = await projectStore.addNode(project.id, canvas.id, {
      type: 'audio', data: { ...request, audioTrackKind: 'bgm' },
    });
    const update = (patch: Record<string, unknown>) => tool === 'opentv_update_node'
      ? OPENTV_MCP_TOOL_MAP.get(tool)!.handler({ projectId: project.id, nodeId: node.id, data: patch }, deps)
      : runtime.executeNativeTool(session, tool, { nodeId: node.id, ...patch });
    const checkMusic = async () => {
      const { data } = (await projectStore.getCanvas(project.id, canvas.id)).nodes[0];
      assert.deepEqual([data.providerId, data.model, data.mode, data.audioTrackKind],
        [providerId, 'music_v2', 'text-to-music', 'bgm']);
    };
    await update({ model: 'music_v2' });
    await checkMusic();
    await update({ model: 'tts-1', mode: 'text-to-speech' });
    await update({ model: providerId + '/music_v2' });
    await checkMusic();
    for (const conflict of [{ mode: 'text-to-speech' }, { audioTrackKind: 'voiceover' }, { audioTrackKind: 'sfx' }]) {
      await assert.rejects(update({ model: music.id, ...conflict }), ModelUnavailableError);
    }
    await setCuratedAliases(service);
    if (tool === 'update_node') {
      await assert.rejects(runtime.executeNativeTool(session, 'add_node', {
        type: 'audio', model: 'minimax-music', audioTrackKind: 'sfx',
      }), ModelUnavailableError);
      assert.equal((await projectStore.getCanvas(project.id, canvas.id)).nodes.length, 1);
    }
    await assert.rejects(update({ model: 'minimax-music', audioTrackKind: 'voiceover' }), ModelUnavailableError);
    await assert.rejects(update({ model: 'gemini-tts', audioTrackKind: 'bgm' }), ModelUnavailableError);
    await checkMusic();
    await update({ model: 'gemini-tts' });
    await update({ model: 'minimax-music' });
    const saved = (await projectStore.getCanvas(project.id, canvas.id)).nodes[0].data;
    assert.deepEqual([saved.providerId, saved.model, saved.mode, saved.audioTrackKind],
      [providerId, music.id, 'text-to-music', 'bgm']);
    await update({ model: 'music_v2' });
    await assert.rejects(update({ model: 'music_v2_5' }), ModelUnavailableError);
    await assert.rejects(update({ providerId, model: '', audioTrackKind: 'bgm' }), ModelUnavailableError);
    await checkMusic();
    assert.deepEqual(calls, []);
  });
}

test('unbound BGM fails preflight even without a compatible audio default', async t => {
  const { service, calls } = await setup(t);
  await service.upsertProvider({ id: providerId, defaultAudioModel: '' });
  const adapter = createWorkflowProviderAdapter(service);
  for (const track of [{ audioTrackKind: 'bgm' as const }, { mode: 'text-to-music' }]) {
    const node = { ...audioNode, data: { ...audioNode.data, ...track } };
    await assert.rejects(adapter.validateMediaBindings([node]), ModelUnavailableError);
  }
  assert.deepEqual(calls, []);
});

test('exact matches for curated aliases also validate the requested music track', async t => {
  const { service, calls } = await setup(t);
  const [entry] = await service.listModels({ modality: 'audio', providerId });
  const alias = 'minimax-music';
  await service.upsertProvider({ id: providerId, customModels: [{ ...entry, aliases: [alias] }] });
  const resolve = (audioTrackKind: 'bgm' | 'voiceover' | 'sfx') =>
    service.resolveModel(alias, 'audio', undefined, undefined, { mode: 'text-to-music', audioTrackKind });
  assert.equal((await resolve('bgm')).model.id, music.id);
  await assert.rejects(resolve('voiceover'), ModelUnavailableError);
  await assert.rejects(resolve('sfx'), ModelUnavailableError);
  assert.deepEqual(calls, []);
});

test('curated aliases reject incompatible tracks before binding a new node', async t => {
  const { service, calls } = await setup(t, [music, { id: 'tts-1' }]);
  await setCuratedAliases(service);
  const model = 'minimax-music';
  const bind = (patch: { model: string; mode?: string; audioTrackKind?: 'bgm' | 'sfx' | 'voiceover' }) =>
    service.resolveNodeModelBinding({ nodeType: 'audio', ...patch });
  for (const patch of [
    { model, audioTrackKind: 'voiceover' }, { model, mode: 'text-to-speech' }, { model, audioTrackKind: 'sfx' },
    { model, mode: 'text-to-music', audioTrackKind: 'sfx' }, { model: 'gemini-tts', audioTrackKind: 'bgm' },
  ] as const) {
    await assert.rejects(bind(patch), ModelUnavailableError);
    await assert.rejects(bindNewNodeModel(service, 'audio', { ...patch }, {}), ModelUnavailableError);
  }
  assert.deepEqual(await bind({ model, audioTrackKind: 'bgm' }), { providerId, model: music.id });
  assert.deepEqual(await bind({ model: 'gemini-tts', audioTrackKind: 'voiceover' }), { providerId, model: 'tts-1' });
  assert.deepEqual(calls, []);
});

test('preflight checks curated aliases on saved nodes without a provider', async t => {
  const { service, calls } = await setup(t, [music, { id: 'tts-1' }]);
  await setCuratedAliases(service);
  const adapter = createWorkflowProviderAdapter(service);
  for (const [model, audioTrackKind] of [['minimax-music', 'sfx'], ['gemini-tts', 'bgm']] as const) {
    const data = { ...audioNode.data, model, audioTrackKind };
    await assert.rejects(adapter.validateMediaBindings([{ ...audioNode, data }]), ModelUnavailableError);
  }
  assert.deepEqual(calls, []);
});

test('a curated music alias can infer the track only on model-only updates', async t => {
  const { service, calls } = await setup(t);
  await setCuratedAliases(service);
  const model = 'minimax-music';
  const inferAudioMode = true;
  const resolved = await service.resolveModel(model, 'audio', undefined, undefined, { inferAudioMode });
  assert.equal(resolved.model.id, music.id);
  await assert.rejects(service.resolveModel(model, 'audio'), ModelUnavailableError);
  await assert.rejects(service.resolveModel(model, 'audio', undefined, undefined, { inferAudioMode, mode: 'tts' }), ModelUnavailableError);
  await assert.rejects(service.resolveNodeModelBinding({ nodeType: 'audio', model, inferAudioMode, audioTrackKind: 'sfx' }), ModelUnavailableError);
  assert.deepEqual(calls, []);
});

test('a music-only channel without a default leaves unbound speech to the next TTS channel', async t => {
  const { service, calls } = await setup(t);
  await service.upsertProvider({ id: 'speech', baseUrl: 'https://speech.example/v1', defaultAudioModel: 'tts-1', apiKey: 'fixture' });
  const adapter = createWorkflowProviderAdapter(service);
  const audioTrackKind = 'voiceover' as const;
  await adapter.validateMediaBindings([{ ...audioNode, data: { ...audioNode.data, audioTrackKind } }]);
  const result = await service.generateAudio({ audioTrackKind, prompt: 'Hello' });
  assert.deepEqual([result.providerId, result.modelId], ['speech', 'tts-1']);
  assert.deepEqual(calls.map(call => call.url), ['https://speech.example/v1/audio/speech']);
  await assert.rejects(service.generateAudio({ audioTrackKind: 'bgm', prompt: 'Piano' }), ModelUnavailableError);
  assert.equal(calls.length, 1);
});
