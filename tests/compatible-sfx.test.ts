import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { createWorkflowProviderAdapter, ProviderService } from '../server/providers/store.ts';
import { compatibleCatalog, compatibleSfxEndpoint, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import type { ModelDescriptor } from '../shared/types.ts';
import { modelDefaults } from '../web/src/platform/models.ts';
import { makeValidPng, makeValidWav, VALID_MP3_BUFFER } from './fixtures/media.ts';

const providerId = 'effects';
const baseUrl = 'https://effects.example/v1';
const model = 'eleven_text_to_sound_v3';
const input = { providerId, model, prompt: '  Rain on glass  ', mode: 'text-to-sfx', audioTrackKind: 'sfx' } as const;
const wav = makeValidWav();
const audio = () => new Response(Uint8Array.from(wav), { headers: { 'content-type': 'audio/wav; charset=binary' } });

async function setup(context: TestContext, respond: () => Response = audio) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-compatible-sfx-'));
  context.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: providerId, baseUrl: baseUrl + '/', apiKey: 'fixture' });
  const calls: Array<{ url: string; init: RequestInit }> = [];
  context.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url === 'https://empty.example/v1/models') return Response.json({ data: [{ id: 'tts-1' }] });
    if (url === baseUrl + '/models') return Response.json({ data: [
      { id: model }, { id: 'eleven_text_to_sound_v2' }, { id: 'tts-1' }, { id: 'music', task: 'music' },
      { id: 'just-sfx', task: 'sound_effects' }, { id: 'whisper-1' },
    ] });
    calls.push({ url, init });
    return respond();
  });
  return { service, root, calls };
}

test('only known ElevenLabs IDs or declared gateways expose effects, and explicit restrictions win', () => {
  const channel = { providerId, baseUrl };
  const rows = readCompatibleCatalog([
    { id: model }, { id: 'foley', protocol: 'elevenlabs-sfx', supported_modes: ['text_to_sound_effects'] },
    { id: 'foley-sfx' }, { id: 'effects-only', task: 'sfx' }, { id: 'eleven_text_to_sound_v2', task: 'speech' },
    { id: 'disabled', protocol: 'elevenlabs-sfx', enabled: false },
    { id: 'music', protocol: 'elevenlabs-sfx', task: 'music' },
    { id: 'limited', protocol: 'elevenlabs-sfx', supported_modes: ['text-to-speech'] },
    { id: 'silent', protocol: 'elevenlabs-sfx', capabilities: { audio_output: false } },
  ]);
  const models = compatibleCatalog(channel, rows);
  assert.ok(models.every(entry => entry.modality === 'audio'));
  assert.deepEqual(models.filter(entry => entry.available !== false).map(entry => entry.id), [model, 'foley']);
  for (const entry of models.slice(0, 2)) {
    assert.equal(entry.compatible?.protocol, 'elevenlabs-sfx');
    assert.deepEqual(entry.supportedModes, ['text-to-sfx']);
    assert.deepEqual(entry.categories, ['TEXT-TO-SFX']);
  }
  assert.ok(compatibleCatalog({ ...channel, providerId: 'volcengine-ark' }, rows).every(entry => entry.available === false));
});

test('sound effects preserve the existing speech default and require credentials even on keyless gateways', async context => {
  const { service, calls } = await setup(context);
  const models = await service.listModels({ providerId });
  assert.equal(modelDefaults(models, {}).audio, providerId + ':tts-1');
  assert.equal(modelDefaults(models, { audio: model }).audio, providerId + ':' + model);
  await service.upsertProvider({ id: providerId, apiKey: '' });
  const noKey = await service.listModels({ providerId });
  assert.equal(noKey.find(entry => entry.id === model)?.available, false);
  assert.notEqual(noKey.find(entry => entry.id === 'tts-1')?.available, false);
  await service.upsertProvider({ id: providerId, enabled: false });
  await assert.rejects(service.generateAudio(input));
  assert.deepEqual(calls, []);
});

test('mode-only requests resolve an available effect on the selected channel without replacing explicit IDs', async context => {
  const { service, calls } = await setup(context);
  const modeOnly = { providerId, mode: 'text-to-sfx', prompt: 'Thunder' };
  await service.upsertProvider({ id: providerId, defaultAudioModel: 'tts-1' });
  assert.equal((await service.generateAudio(modeOnly)).modelId, model);
  const preferred = 'eleven_text_to_sound_v2';
  await service.upsertProvider({ id: providerId, defaultAudioModel: preferred });
  const graphMedia = await service.mediaCatalog([{ providerId, model: '' }]);
  const binding = await service.resolveNodeModelBinding({ ...modeOnly, nodeType: 'audio', graphMedia });
  assert.deepEqual(binding, { providerId, model: preferred });
  assert.equal((await service.generateAudio({ ...modeOnly, mode: undefined, audioTrackKind: 'sfx' })).modelId, preferred);
  await assert.rejects(service.generateAudio({ ...modeOnly, model: 'gone' }));
  await assert.rejects(service.generateAudio({ ...modeOnly, model: 'tts-1' }));
  await service.upsertProvider({ id: 'empty', baseUrl: 'https://empty.example/v1', apiKey: 'fixture' });
  await assert.rejects(service.generateAudio({ ...modeOnly, providerId: 'empty' }));
  assert.deepEqual(calls.map(call => JSON.parse(String(call.init.body)).model_id), [model, preferred]);
});

test('sound generation preserves gateway prefixes and accepts validated binary MP3 downloads', async context => {
  assert.equal(compatibleSfxEndpoint('https://effects.example'), baseUrl + '/sound-generation');
  assert.equal(compatibleSfxEndpoint('https://effects.example/relay/'), 'https://effects.example/relay/v1/sound-generation');
  for (const url of ['file:///test', baseUrl + '?q=1', baseUrl + '#id', 'https://user@effects.example']) {
    assert.equal(compatibleSfxEndpoint(url), undefined);
  }
  const { service } = await setup(context, () =>
    new Response(Uint8Array.from(VALID_MP3_BUFFER), { headers: { 'content-type': 'application/octet-stream' } }));
  const result = await service.generateAudio(input);
  assert.equal(result.outputs[0].mimeType, 'audio/mpeg');
  assert.deepEqual(result.outputs[0].buffer, VALID_MP3_BUFFER);
});

test('compatible SFX maps workflow text and fractional seconds and returns one standalone audio asset', async context => {
  const { service, calls } = await setup(context);
  const adapter = createWorkflowProviderAdapter(service);
  const result = await adapter.generateAudio({
    ...input, text: '  Slow thunder  ', durationSec: 1.25, beforeDispatch: async () => { assert.equal(calls.length, 0); },
  });
  assert.equal(result.providerId, providerId);
  assert.equal(result.model, model);
  assert.equal(result.voiceId, undefined);
  assert.deepEqual(result.outputs.map(o => [o.buffer, o.mimeType]), [[wav, 'audio/wav']]);
  assert.equal(calls.length, 1);
  const { url, init } = calls[0];
  assert.equal(url, baseUrl + '/sound-generation');
  assert.equal(init.method, 'POST');
  assert.equal(init.redirect, 'error');
  const headers = new Headers(init.headers);
  assert.equal(headers.get('xi-api-key'), 'fixture');
  assert.equal(headers.get('authorization'), null);
  assert.equal(headers.get('content-type'), 'application/json');
  assert.deepEqual(JSON.parse(String(init.body)), { text: 'Slow thunder', duration_seconds: 1.25, model_id: model });
});

test('compatible SFX accepts duration endpoints and omits unspecified duration', async context => {
  const { service, root, calls } = await setup(context);
  const saveToPath = path.join(root, 'effect.wav');
  for (const duration of [0.5, 30, undefined]) {
    await service.generateAudio({ ...input, model: 'eleven_text_to_sound_v2', mode: undefined, duration, saveToPath });
  }
  assert.deepEqual(await readFile(saveToPath), wav);
  assert.deepEqual(calls.map(c => JSON.parse(String(c.init.body))), [0.5, 30, undefined].map(duration =>
    ({ model_id: 'eleven_text_to_sound_v2', text: 'Rain on glass', ...(duration && { duration_seconds: duration }) })));
});

test('compatible SFX accepts a manually declared gateway alias without inferring a protocol from an audio task', async context => {
  const { service, calls } = await setup(context);
  const alias: ModelDescriptor = {
    id: 'foley-custom', providerId, providerKind: 'openai-compatible', name: 'Foley', displayName: 'Foley',
    modality: 'audio', categories: ['TEXT-TO-SFX'], costTier: 'standard', capabilities: { maxTextLength: 15, durations: [2] },
    compatible: { source: 'manual', protocol: 'elevenlabs-sfx', declared: { protocol: 'elevenlabs-sfx', audioTask: 'sound-effects' } },
  };
  for (const claim of [{ task: 'speech' }, { protocol: 'elevenlabs-music' }, { supported_modes: ['text-to-speech'] }]) {
    const rows = readCompatibleCatalog([{ id: alias.id, ...claim }]);
    const [entry] = compatibleCatalog({ providerId, baseUrl, customModels: [alias] }, rows);
    assert.equal(entry.available, false);
  }
  await service.upsertProvider({ id: providerId, customModels: [alias] });
  await assert.rejects(service.generateAudio({ ...input, model: alias.id, duration: 3 }), /duration/);
  await assert.rejects(service.generateAudio({ ...input, model: alias.id, prompt: 'x'.repeat(16) }), /limit/);
  await service.generateAudio({ ...input, model: alias.id });
  assert.equal(JSON.parse(String(calls[0].init.body)).model_id, alias.id);
  await service.upsertProvider({ id: providerId, customModels: [{ ...alias, available: false }] });
  await assert.rejects(service.generateAudio({ ...input, model: alias.id }));
  assert.equal(calls.length, 1);
});

test('incompatible models, tracks, invalid input and missing credentials never reach dispatch', async context => {
  const { service, calls } = await setup(context);
  let dispatched = 0;
  const beforeDispatch = async () => { dispatched++; };
  for (const change of [
    { prompt: ' ' }, { voice: 'nova' }, { mode: 'text-to-music' }, { mode: 'text-to-speech' },
    { audioTrackKind: 'voiceover' }, { audioTrackKind: 'bgm' }, { mode: 'transcription' },
    ...['tts-1', 'whisper-1', 'just-sfx', 'music', 'unknown'].map(model => ({ model })),
    ...[0, 0.49, -1, 30.1, NaN, Infinity].map(duration => ({ duration })),
  ] as const) await assert.rejects(service.generateAudio({ ...input, ...change, beforeDispatch }));
  await service.upsertProvider({ id: providerId, apiKey: '' });
  await assert.rejects(service.generateAudio({ ...input, beforeDispatch }));
  assert.equal(dispatched, 0);
  assert.deepEqual(calls, []);
});

test('compatible SFX rejects non-audio, disguised errors, receipts and timeouts without saving or retrying', async context => {
  const replies = [
    () => Response.json({ error: 'private body' }, { status: 422 }),
    () => Response.json({ id: 'queued' }, { status: 202 }),
    () => Response.json({ error: 'private body' }),
    () => new Response('{"error":"private body"}', { headers: { 'content-type': 'audio/mpeg' } }),
    () => new Response(Uint8Array.from(makeValidPng()), { headers: { 'content-type': 'audio/wav' } }),
    () => new Response(null, { headers: { 'content-type': 'audio/mpeg' } }),
    () => new Response(Uint8Array.from(wav), { headers: { 'content-type': 'audio/wav', 'content-length': '9000000' } }),
    () => { throw new DOMException('Timed out', 'TimeoutError'); },
  ];
  const { service, root, calls } = await setup(context, () => replies[calls.length - 1]());
  const saveToPath = path.join(root, 'bad.mp3');
  for (let i = 0; i < replies.length; i++) {
    await assert.rejects(service.generateAudio({ ...input, saveToPath }), error => {
      assert.doesNotMatch(String(error), /private body|fixture/);
      return true;
    });
    assert.equal(calls.length, i + 1);
    assert.equal(calls[i].url, baseUrl + '/sound-generation');
    await assert.rejects(readFile(saveToPath), { code: 'ENOENT' });
  }
});

test('cancellation at the dispatch boundary stops the SFX POST', async context => {
  const { service, calls } = await setup(context);
  const controller = new AbortController();
  await assert.rejects(service.generateAudio({
    ...input, signal: controller.signal, beforeDispatch: async () => controller.abort(),
  }), { name: 'AbortError' });
  assert.deepEqual(calls, []);
});
