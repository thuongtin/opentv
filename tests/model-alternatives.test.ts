import { upscalePatch } from '../web/src/store/upscalePatch.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadGraphModels } from '../server/projects/account-models.ts';
import { alternativeInputs } from '../shared/alternative-inputs.ts';
import { evaluateCanvasNodeAvailability } from '../web/src/components/canvas/nodeModelAvailability.ts';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { alternativeModelPatch, compatibleModelAdvice, findModelAlternatives, type AlternativeRequest } from '../shared/model-alternatives.ts';
import { bilingualModelAdvice } from '../shared/model-advice-copy.ts';
import { findCuratedModel } from '../shared/model-presets.ts';
import type { CanvasDocument, CanvasNode, ModelDescriptor, ProviderConfig } from '../shared/types.ts';
import { createWorkflowProviderAdapter, ModelUnavailableError, ProviderService } from '../server/providers/store.ts';

const relay: ProviderConfig = { kind: 'openai-compatible', id: 'studio', name: 'Studio', enabled: true, baseUrl: 'https://studio.invalid' };
const ark: ProviderConfig = { ...relay, id: 'ark-west', name: 'West', hasApiKey: true };
const account: ProviderConfig = { kind: 'opendesign-account', id: 'opendesign-account', name: 'OpenDesign', enabled: true };
const atlas: ProviderConfig = { kind: 'atlascloud', id: 'atlascloud', name: 'Atlas', enabled: true, hasApiKey: true };
const providers = [relay, ark, account, atlas];
const [unknown, denied, unsupported, disabled] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
  readCompatibleCatalog([
    { id: 'alias', modality: 'image' },
    { id: 'studio-image', capabilities: { edits: false } },
    { id: 'video-alias', modality: 'video', protocol: 'ark-video' },
    { id: 'image-off', enabled: false },
  ]));
const [limited, edit] = compatibleCatalog({ providerId: ark.id, baseUrl: ark.baseUrl! },
  readCompatibleCatalog([{ id: 'doubao-seedream-4-5', capabilities: { max_input_images: 1 } }, { id: 'doubao-seedream-5-0-lite' }]));
const cloud: ModelDescriptor = {
  id: 'opendesign:edit', displayName: 'Photo', name: 'Photo', modality: 'image', providerKind: account.kind,
  providerId: account.id, categories: ['IMAGE-TO-IMAGE'], costTier: 'standard', capabilities: { maxInputImages: 4 },
};
const catalog = { providers, models: [cloud, limited, edit, denied], signedIn: true };
const request: AlternativeRequest = { modality: 'image', images: 1, data: { mode: 'image-to-image', resolution: '2K' } };

test('unconfirmed editing, explicit refusal, disabled models and missing endpoints are distinct', () => {
  assert.deepEqual(compatibleModelAdvice(unknown, relay, request, catalog), { failure: { code: 'unconfirmed' } });
  assert.deepEqual(compatibleModelAdvice(disabled, relay, request, catalog), { failure: { code: 'disabled' } });
  const video = compatibleModelAdvice(unsupported, { ...relay, hasApiKey: true }, { modality: 'video', data: { mode: 'text-to-video' } }, catalog);
  assert.deepEqual(video, { failure: { code: 'missing_endpoint' } });
  const advice = compatibleModelAdvice(denied, relay, request, catalog)!;
  assert.equal(advice.failure.code, 'editing_unsupported');
  assert.equal(advice.alternatives?.[0].id, cloud.id);
  assert.match(bilingualModelAdvice(advice, relay), /不支持参考图编辑。.*OpenDesign 的 Photo.*发送至 OpenDesign.*工作区计费/);
  assert.match(bilingualModelAdvice(advice, relay), /Photo from OpenDesign.*assets go to OpenDesign.*billed/);
});

test('no recommendations for missing sources, keys, disabled providers, or stale catalogs', () => {
  assert.deepEqual(compatibleModelAdvice(denied, relay, { ...request, images: 0 }, catalog), { failure: { code: 'editing_unsupported' } });
  assert.deepEqual(compatibleModelAdvice(edit, ark, { ...request, images: 0 }, catalog), { failure: { code: 'missing_source' } });
  assert.deepEqual(compatibleModelAdvice(limited, { ...ark, hasApiKey: false }, request, catalog), { failure: { code: 'missing_key' } });
  assert.deepEqual(compatibleModelAdvice(limited, { ...ark, enabled: false }, request, catalog), { failure: { code: 'disabled' } });
  assert.deepEqual(compatibleModelAdvice(denied, relay, request, {
    ...catalog, warnings: [{ code: 'provider_catalog_failed', providerId: relay.id, message: 'timeout' }],
  }), { failure: { code: 'editing_unsupported' } });
  const advice = compatibleModelAdvice(denied, relay, request, {
    ...catalog, signedIn: false, warnings: [{ code: 'provider_catalog_failed', providerId: ark.id, message: 'offline' }],
  })!;
  assert.equal(advice.alternatives, undefined);
  assert.doesNotMatch(bilingualModelAdvice(advice, relay), /可改用|没有可用的同能力模型/);
  assert.doesNotMatch(bilingualModelAdvice(advice, relay), /Try |billed/);
});

test('input limits, same-channel priority, duplicate IDs and exact specifications', () => {
  const other = { ...ark, id: 'ark-east', name: 'East' };
  const sameId = { ...edit, id: limited.id, providerId: other.id };
  const advice = compatibleModelAdvice(limited, ark, { ...request, images: 2 }, {
    providers: [...providers, other], models: [cloud, sameId, sameId, limited, edit, { ...edit, available: false, id: 'off' }],
    signedIn: true, preferredModelId: sameId.id,
  })!;
  assert.deepEqual(advice.failure, { code: 'image_limit', limit: 1 });
  assert.deepEqual(advice.alternatives?.map(m => [m.providerId, m.id]), [[ark.id, edit.id], [other.id, limited.id], [account.id, cloud.id]]);
  assert.deepEqual(findModelAlternatives({ ...request, images: 3 }, {
    ...catalog, models: [limited, { ...edit, capabilities: { ...edit.capabilities, resolutions: ['4K'] } },
      { ...cloud, capabilities: { maxInputImages: 2 } }, { ...cloud, capabilities: {} }],
  }), []);
  assert.deepEqual(findModelAlternatives(request, { ...catalog, providers: [account, { ...ark, hasApiKey: false }], signedIn: false }), []);
});

test('upscale is not edit and strict scale matching never drops the original', () => {
  const upscaler = findCuratedModel('atlascloud/image-upscaler')!;
  const options = { ...catalog, models: [upscaler, cloud] };
  const upscale = { ...request, data: { mode: 'upscale', outscale: 3 } };
  const advice = compatibleModelAdvice(unknown, relay, upscale, options)!;
  assert.deepEqual(advice.failure, { code: 'missing_endpoint' });
  const fixed = compatibleModelAdvice(edit, ark, upscale, options)!;
  assert.deepEqual(fixed.failure, { code: 'unsupported_scale', scale: 3 });
  assert.deepEqual(advice.alternatives?.map(m => m.id), [upscaler.id]);
  assert.match(bilingualModelAdvice(fixed, ark), /3×.*assets go to Atlas.*billing/);
  assert.deepEqual(findModelAlternatives({ ...upscale, images: 2 }, options), []);
  assert.deepEqual(findModelAlternatives(request, options).map(m => m.id), [cloud.id]);
});

test('two slots are not a last frame, audio output is not an audio input, and a voice cannot move to a different enum', () => {
  const video: ModelDescriptor = { ...cloud, modality: 'video', categories: ['IMAGE-TO-VIDEO'], supportsAudioOutput: true };
  const frames = { ...video, supportedModes: ['first-last-frame'] };
  const req: AlternativeRequest = { modality: 'video', data: { mode: 'first-last-frame' }, images: 2, firstFrame: true, lastFrame: true };
  const candidates = { ...catalog, models: [video, frames] };
  assert.equal(findModelAlternatives(req, candidates).length, 1);
  assert.deepEqual(findModelAlternatives({ ...req, lastFrame: false }, candidates), []);
  assert.deepEqual(findModelAlternatives({ ...req, audio: 1 }, candidates), []);
  assert.deepEqual(findModelAlternatives({ modality: 'audio', data: { mode: 'text-to-speech', voiceId: 'chosen' } }, {
    ...catalog, models: [{ ...cloud, modality: 'audio', categories: ['TEXT-TO-SPEECH'], capabilities: { voices: ['other'] } }],
  }), []);
});

test('workflow preflight uses a loaded catalog and never dispatches or discovers alternatives', async () => {
  const service = {
    listProviders: async () => providers,
    listModels: () => assert.fail('unexpected discovery'), recoverVideo: () => assert.fail('unexpected dispatch'),
    resolveModel: async () => ({ model: denied, provider: relay }),
    alternativeCatalog: () => ({ models: [cloud], warnings: [] }),
  } as unknown as ProviderService;
  const adapter = createWorkflowProviderAdapter(service);
  await assert.rejects(adapter.validateMediaBindings([{
    id: 'node', type: 'image', position: { x: 0, y: 0 },
    data: { label: 'Image', nodeType: 'image', status: 'idle', model: denied.id, providerId: relay.id, mode: 'image-to-image' },
  }], undefined, new Map([['node', { imagePaths: ['__planned_image__:source'] }]])), error => {
    assert.ok(error instanceof ModelUnavailableError);
    assert.equal(error.advice?.failure.code, 'editing_unsupported');
    assert.deepEqual(error.alternatives, [cloud.id]);
    assert.match(error.message, /Photo from OpenDesign.*参考图编辑/);
    return true;
  });
});

test('compatible advice counts planned and locked images and reports destination and billing in both languages', () => {
  const provider: ProviderConfig = { id: 'ark-local', name: 'Ark', baseUrl: 'https://ark.invalid',
    kind: 'openai-compatible', enabled: true, hasApiKey: true };
  const model: ModelDescriptor = {
    ...cloud, id: 'doubao-seedream-4-5', providerId: provider.id, providerKind: provider.kind,
    supportedModes: ['image-to-image'], supportsReferenceImages: true, capabilities: { maxInputImages: 1 },
  };
  const other = { ...cloud, categories: ['IMAGE-TO-IMAGE'], supportedModes: ['image-to-image'],
    supportsReferenceImages: true, capabilities: { maxInputImages: 2 } };
  const node: CanvasNode = { id: 'target', type: 'image', position: { x: 0, y: 0 }, data: {
    label: 'Edit', status: 'idle', nodeType: 'image', providerId: provider.id, model: model.id, mode: 'image-to-image',
  } };
  const source = { ...node, id: 'source' };
  const canvas = { nodes: [source, node], edges: [{ id: 'e', source: source.id, target: node.id }],
    consistencyLock: { locked: true, characterIds: ['actor'] } } as CanvasDocument;
  const params: Parameters<typeof evaluateCanvasNodeAvailability>[0] = {
    node, canvas, plannedNodeIds: new Set(['source']), entities: [{ id: 'actor', name: 'Actor', kind: 'character', description: '', visualPrompt: '', refAssetPath: 'actor.png' }],
    models: [model, other], providers: [provider, account], accountStatus: { signedIn: true, mode: 'opendesign', connectorInstalled: true, checkedAt: '' },
    modelsLoaded: true, modelsStatus: 'ready', modelWarnings: [], isZh: true,
  };
  for (const isZh of [true, false]) {
    const result = evaluateCanvasNodeAvailability({ ...params, isZh });
    assert.equal(result.ready, false);
    assert.deepEqual(result.failure, { code: 'image_limit', limit: 1 });
    assert.equal(result.alternatives?.[0].id, other.id);
    assert.match(result.reason, isZh ? /最多支持 1 张.*发送至 OpenDesign.*工作区计费/ : /at most 1.*assets go to OpenDesign.*billed/);
  }
  const actor = params.entities![0];
  const local = { ...node, data: { ...node.data, inputAssets: [
    { id: 'a', kind: 'image' as const, name: 'Actor', relativePath: 'actor.png', createdAt: '' },
  ] } };
  const detached = { ...canvas, edges: [] };
  assert.equal(alternativeInputs(local, detached, undefined, [actor]).images, 1);
  const locked = { ...actor, refAssetPath: 'other.png' };
  const framed = { ...local, type: 'video' as const, data: { ...local.data, mode: 'image-to-video' } };
  assert.equal(alternativeInputs(framed, detached, undefined, [locked]).images, 1);
  framed.data.mode = 'reference-to-video';
  assert.equal(alternativeInputs(framed, detached, undefined, [locked]).images, 2);
  const planned = { ...actor, refAssetPath: undefined, refNodeId: source.id };
  assert.equal(alternativeInputs(local, detached, params.plannedNodeIds, [planned]).images, 2);
  // P2 infers the unrendered source from the edge even without a separate run plan.
  const inferred = evaluateCanvasNodeAvailability({ ...params, plannedNodeIds: undefined });
  assert.equal(inferred.ready, false);
  assert.deepEqual(inferred.failure, { code: 'image_limit', limit: 1 });
});

test('unavailable compatible entries cannot bypass key, provider or catalog checks through generic suggestions', () => {
  const entry = unsupported;
  const node: CanvasNode = { id: 'target', type: 'video', position: { x: 0, y: 0 }, data: {
    label: 'Video', status: 'idle', nodeType: 'video', providerId: relay.id, model: entry.id, mode: 'text-to-video',
  } };
  const video = { ...cloud, modality: 'video' as const, categories: ['TEXT-TO-VIDEO'] };
  const params: Parameters<typeof evaluateCanvasNodeAvailability>[0] = {
    node, models: [entry, video], providers: [{ ...relay, hasApiKey: true }, account],
    accountStatus: { signedIn: true, mode: 'opendesign', connectorInstalled: true, checkedAt: '' },
    modelsLoaded: true, modelsStatus: 'ready', modelWarnings: [], isZh: false,
  };
  const inactive = { ...relay, enabled: false, hasApiKey: true };
  assert.deepEqual(compatibleModelAdvice(undefined, inactive, { modality: 'video', data: node.data },
    { models: [video], providers: [inactive, account], signedIn: true }), { failure: { code: 'disabled' } });
  for (const [code, patch] of [
    ['disabled', { models: [{ ...entry, compatible: { ...entry.compatible!, declared: { available: false } } }, video] }],
    ['missing_endpoint', { providers: [relay, account] }],
    ['missing_endpoint', { modelsStatus: 'error' }],
    ['missing_endpoint', { modelsStatus: 'loading' }],
  ] as const) {
    const result = evaluateCanvasNodeAvailability({ ...params, ...patch });
    assert.equal(result.ready, false);
    assert.equal(result.suggestedModel, undefined);
    assert.deepEqual(result.failure, { code });
    assert.equal(result.alternatives, undefined);
    assert.doesNotMatch(result.reason, /No available model|Try /);
  }
});

test('a cold cache, inherited unverified voices and invalid default durations never produce false matches', () => {
  assert.deepEqual(compatibleModelAdvice(denied, relay, request, { ...catalog, incomplete: true }), {
    failure: { code: 'editing_unsupported' },
  });
  const speech: ModelDescriptor = {
    ...unknown, modality: 'audio', supportedModes: ['text-to-speech'], categories: ['TEXT-TO-SPEECH'],
    compatible: { source: 'catalog', protocol: 'openai-speech', declared: {} }, capabilities: {},
  };
  const voice: AlternativeRequest = { modality: 'audio', data: {
    model: 'previous', providerId: ark.id, mode: 'text-to-speech', voiceId: 'custom', voiceSource: 'selected',
  } };
  assert.deepEqual(findModelAlternatives(voice, { ...catalog, models: [speech] }), []);
  assert.equal(findModelAlternatives(voice, { ...catalog, models: [{ ...speech, capabilities: { voices: ['custom'] } }] }).length, 1);
  const video: ModelDescriptor = { ...cloud, modality: 'video', categories: ['TEXT-TO-VIDEO'], capabilities: {} };
  assert.deepEqual(findModelAlternatives({ modality: 'video', data: { mode: 'text-to-video', durationSec: 15 } },
    { ...catalog, models: [video] }), []);
});

test('compatible effects require a key, supported duration and no carried speech input', () => {
  const [effect] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
    readCompatibleCatalog([{ id: 'foley', protocol: 'elevenlabs-sfx' }]));
  const req: AlternativeRequest = { modality: 'audio', data: { mode: 'text-to-sfx', prompt: 'Rain', durationSec: 2 } };
  const options = { ...catalog, models: [effect], providers: [{ ...relay, hasApiKey: true }] };
  assert.equal(findModelAlternatives(req, options).length, 1);
  const implicit = { modality: 'audio' as const, data: { model: effect.id, providerId: relay.id } };
  assert.equal(compatibleModelAdvice(effect, options.providers[0], implicit, options), undefined);
  assert.deepEqual(compatibleModelAdvice({ ...effect, available: false, disabledReason: 'Sound effects require an API key.' },
    relay, implicit, options), { failure: { code: 'missing_key' } });
  assert.deepEqual(findModelAlternatives(req, { ...options, providers: [relay] }), []);
  for (const patch of [{ durationSec: 40 }, { voiceId: 'carry' }]) {
    assert.deepEqual(findModelAlternatives({ ...req, data: { ...req.data, ...patch } }, options), []);
  }
});

test('manual models survive failed discovery while catalog-only rows remain stale', () => {
  const manual = { ...unknown, compatible: { ...unknown.compatible!, source: 'manual' as const } };
  const failed = { ...catalog, warnings: [{ code: 'provider_catalog_failed' as const, providerId: relay.id, message: '404' }] };
  const text: AlternativeRequest = { modality: 'image', images: 0, data: { mode: 'text-to-image' } };
  assert.equal(compatibleModelAdvice(manual, relay, text, failed), undefined);
  assert.equal(compatibleModelAdvice(unknown, relay, text, failed)?.failure.code, 'stale_catalog');
  assert.deepEqual(compatibleModelAdvice(denied, relay, { ...request, images: undefined }, catalog), {
    failure: { code: 'editing_unsupported' },
  });
});

test('an implicit image edit is runnable after switching to an edit-only account model', () => {
  const node: CanvasNode = { id: 'edit', type: 'image', position: { x: 0, y: 0 }, data: {
    label: 'Lake', nodeType: 'image', status: 'idle', model: denied.id, providerId: relay.id, mode: 'text-to-image',
    prompt: 'Sunset', inputAssets: [{ id: 'lake', kind: 'image', relativePath: 'lake.png', name: 'Lake', createdAt: '' }],
  } };
  const params: Parameters<typeof evaluateCanvasNodeAvailability>[0] = {
    node, providers: [relay, account], models: [denied, cloud], modelsLoaded: true, modelsStatus: 'ready',
    accountStatus: { signedIn: true, mode: 'opendesign', connectorInstalled: true, checkedAt: '' }, modelWarnings: [], isZh: false,
  };
  const result = evaluateCanvasNodeAvailability(params);
  assert.equal(result.ready, false);
  const patch = alternativeModelPatch(result.alternatives![0], node.data);
  assert.deepEqual(patch, { model: cloud.id, providerId: cloud.providerId, mode: 'image-to-image' });
  assert.equal(evaluateCanvasNodeAvailability({ ...params, node: { ...node, data: { ...node.data, ...patch } } }).ready, true);
});

test('graph reports count unrun upstream images for edits and upscaling', async () => {
  const service = {
    listProviders: async () => [ark],
    mediaCatalog: async () => () => ({ model: edit.id, providerId: ark.id, entry: edit }),
  } as unknown as ProviderService;
  const source: CanvasNode = { id: 'source', type: 'image', position: { x: 0, y: 0 }, data: {
    nodeType: 'image', label: 'Source', status: 'idle', model: edit.id, providerId: ark.id, prompt: 'Lake', mode: 'text-to-image',
  } };
  const graph = await loadGraphModels(service, [source.data]);
  for (const mode of ['image-to-image', 'upscale']) {
    const target = { ...source, id: 'edit', data: { ...source.data, mode } };
    const nodes = [source, target];
    assert.deepEqual(graph?.report(nodes, { nodes, edges: [{ id: 'link', source: source.id, target: target.id }] }), {});
  }
});

test('speech length limits use the dialogue sent to the candidate', () => {
  const speech: ModelDescriptor = { ...cloud, modality: 'audio', categories: ['TEXT-TO-SPEECH'],
    capabilities: { voices: ['custom'], maxTextLength: 4 } };
  const data = { mode: 'text-to-speech', prompt: 'ok', dialogueText: 'longer', voiceId: 'custom' };
  const options = { ...catalog, models: [speech] };
  assert.deepEqual(findModelAlternatives({ modality: 'audio', data }, options), []);
  assert.equal(findModelAlternatives({ modality: 'audio', data: { ...data, dialogueText: 'ok' } }, options).length, 1);
});

test('lock-only references never convert text generation to an edit requiring a source', async () => {
  const node: CanvasNode = { id: 'text', type: 'image', position: { x: 0, y: 0 }, data: {
    nodeType: 'image', label: 'Lake', status: 'idle', model: limited.id, providerId: ark.id, prompt: 'Lake', mode: 'text-to-image',
  } };
  const canvas = { nodes: [node], edges: [], consistencyLock: { locked: true, characterIds: ['a', 'b'] } };
  const inputs = alternativeInputs(node, canvas, undefined, ['a', 'b'].map(id => ({
    id, name: id, kind: 'character' as const, description: '', visualPrompt: '', refAssetPath: id + '.png',
  })), true);
  const dual = { ...cloud, id: 'opendesign:dual', categories: ['TEXT-TO-IMAGE', 'IMAGE-TO-IMAGE'] };
  const advice = compatibleModelAdvice(limited, ark, { modality: 'image', data: node.data, ...inputs },
    { ...catalog, models: [cloud, dual] });
  assert.equal(advice?.failure.code, 'image_limit');
  assert.deepEqual(advice?.alternatives?.map(item => item.id), [dual.id]);
  const patch = alternativeModelPatch(advice!.alternatives![0], node.data);
  assert.equal({ ...node.data, ...patch }.mode, 'text-to-image');
  const adapter = createWorkflowProviderAdapter({
    listModels: () => assert.fail('unexpected discovery'),
    recoverVideo: () => assert.fail('unexpected dispatch'),
    listProviders: async () => providers,
    resolveModel: async () => ({ model: limited, provider: ark }),
    alternativeCatalog: () => ({ models: [cloud, dual], warnings: [] }),
  } as unknown as ProviderService);
  await assert.rejects(adapter.validateMediaBindings([node], undefined, new Map([[node.id, {
    imagePaths: [], consistencyImagePaths: ['a.png', 'b.png'],
  }]])), error => {
    assert.ok(error instanceof ModelUnavailableError);
    assert.equal(error.advice?.failure.code, 'image_limit');
    assert.deepEqual(error.alternatives, [dual.id]);
    assert.equal(error.advice?.alternatives?.[0].editModeRequired, undefined);
    return true;
  });
});

test('alternative snapshots expire when the failed provider retry becomes due or recovers', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'opentv-snapshot-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(join(dir, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: 'atlascloud', enabled: false });
  const baseUrl = 'https://recovery.invalid/v1';
  const providerId = 'recovery';
  await service.upsertProvider({ id: providerId, baseUrl, apiKey: 'fixture' });
  let recovered = false;
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    assert.equal(url, baseUrl + '/models');
    calls++;
    return recovered ? Response.json({ data: [{ id: 'gpt-image-2' }] }) : new Response(null, { status: 503 });
  });
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
  await service.listModelsWithWarnings({ refresh: true });
  assert.ok(service.alternativeCatalog()?.warnings.some(w => w.providerId === providerId));
  t.mock.timers.tick(4999);
  assert.ok(service.alternativeCatalog());
  t.mock.timers.tick(1);
  assert.equal(service.alternativeCatalog(), undefined);
  assert.equal(calls, 1);
  await service.listModelsWithWarnings();
  assert.ok(service.alternativeCatalog()?.warnings.some(w => w.code === 'provider_catalog_failed' && w.providerId === providerId));
  recovered = true;
  await service.listModelsWithWarnings({ providerId, refresh: true, retry: 'manual' });
  assert.equal(service.alternativeCatalog(), undefined);
  assert.equal(calls, 3);
  assert.equal((await service.listModelsWithWarnings()).models.some(m => m.id === 'gpt-image-2'), true);
  assert.equal(service.alternativeCatalog()?.warnings.some(w => w.providerId === providerId), false);
});

test('a non-Ark edit route cannot drop an explicit aspect ratio or resolution', () => {
  const [gpt, sized] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
    readCompatibleCatalog([{ id: 'gpt-image-1' }, { id: 'gpt-image-2' }]));
  assert.equal(sized.capabilities?.strictImageSize, true);
  const json = { ...gpt, id: 'json', compatible: { ...gpt.compatible!, protocol: 'openai-images-edit-json' as const } };
  const options = { ...catalog, models: [gpt, json, edit, sized] };
  for (const spec of [{ aspectRatio: '16:9' }, { resolution: '2K' }] as const) {
    assert.deepEqual(findModelAlternatives({ ...request, data: { mode: 'image-to-image', ...spec } }, options)
      .map(item => item.id), [edit.id, sized.id]);
  }
  assert.deepEqual(findModelAlternatives({ ...request, data: { mode: 'image-to-image', aspectRatio: 'auto' } }, options)
    .map(item => item.id), [gpt.id, json.id, edit.id]);
});

const imageNode: CanvasNode = { id: 'source', type: 'image', position: { x: 0, y: 0 },
  data: { nodeType: 'image', status: 'idle', label: 'Source', prompt: 'Lake' } };

test('Dock without a run plan keeps Ark i2v available and only offers i2v for a pending first frame', () => {
  const [i2v] = compatibleCatalog({ providerId: ark.id, baseUrl: ark.baseUrl! },
    readCompatibleCatalog([{ id: 'doubao-seedance-1-0-lite-i2v-250428' }]));
  const node: CanvasNode = { id: 'clip', type: 'video', position: { x: 0, y: 0 }, data: {
    nodeType: 'video', status: 'idle', label: 'Clip', model: i2v.id, providerId: ark.id,
  } };
  const canvas = { nodes: [imageNode, node], edges: [{ id: 'link', source: imageNode.id, target: node.id }] } as CanvasDocument;
  const t2v = { ...i2v, id: 'text', supportedModes: ['text-to-video'] };
  const params = { node, canvas, providers: [ark, { ...relay, hasApiKey: true }], models: [t2v, i2v, unsupported], accountStatus: null, isZh: false,
    modelsLoaded: true, modelsStatus: 'ready' as const, modelWarnings: [] };
  assert.equal(evaluateCanvasNodeAvailability(params).ready, true);
  const result = evaluateCanvasNodeAvailability({ ...params, node: {
    ...node, data: { ...node.data, model: unsupported.id, providerId: relay.id },
  } });
  assert.equal(result.ready, false);
  assert.deepEqual(result.alternatives?.map(item => item.id), [i2v.id]);
});

test('inferred inputs count pending video, audio and locked character nodes, respecting explicit plans and uploads', () => {
  const clip: CanvasNode = { ...imageNode, id: 'clip', type: 'video' };
  const sound: CanvasNode = { ...imageNode, id: 'sound', type: 'audio' };
  const target: CanvasNode = { ...clip, id: 'target', data: { ...clip.data, mode: 'reference-to-video', inputAssets: [
    { kind: 'image', name: 'A', relativePath: 'a.png', id: 'a', createdAt: '' },
  ] } };
  const canvas = { nodes: [imageNode, clip, sound, target], edges: [clip, sound].map(n => ({
    id: n.id, source: n.id, target: target.id,
  })), consistencyLock: { locked: true, characterIds: ['actor'] } };
  const entities = [{ id: 'actor', name: 'Actor', kind: 'character' as const, description: '', visualPrompt: '', refNodeId: imageNode.id }];
  const inputs = alternativeInputs(target, canvas, undefined, entities);
  assert.deepEqual([inputs.images, inputs.videos, inputs.audio], [2, 1, 1]);
  const explicit = alternativeInputs(target, canvas, new Set(), entities);
  assert.deepEqual([explicit.images, explicit.videos, explicit.audio], [1, 0, 0]);
  const uploads = { ...imageNode, data: { ...imageNode.data, prompt: '', inputAssets: ['a', 'b'].map(id =>
    ({ id, kind: 'image' as const, name: id, createdAt: '', relativePath: id + '.png' })) } };
  assert.equal(alternativeInputs(clip, { nodes: [uploads, clip], edges: [{ id: 'e', source: uploads.id, target: clip.id }] }).images, 2);
});

test('a remote alias claiming edits is unconfirmed and never triggers a provider switch', () => {
  for (const capabilities of [{ edits: true }, { protocol: 'openai-images-edit' }]) {
    const [alias] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
      readCompatibleCatalog([{ id: 'studio-alias', modality: 'image', capabilities }]));
    assert.deepEqual(compatibleModelAdvice(alias, relay, request, catalog), { failure: { code: 'unconfirmed' } });
  }
});

test('uploads with the default mode preserve both images while transforms count as one result', () => {
  const upload = { ...imageNode, data: { ...imageNode.data, prompt: '', mode: 'text-to-image',
    inputAssets: ['a', 'b'].map(id => ({ id, name: id, kind: 'image' as const, relativePath: id + '.png', createdAt: '' })) } };
  const target = { ...imageNode, id: 'target' };
  const graph = { nodes: [upload, target], edges: [{ id: 'e', source: upload.id, target: target.id }] };
  assert.equal(alternativeInputs(target, graph).images, 2);
  upload.data.mode = 'upscale';
  assert.equal(alternativeInputs(target, graph).images, 1);
});

test('a failed automatic discovery marks the aggregate snapshot and an explicit refresh invalidates it', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'opentv-auto-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(join(dir, 'config.json'));
  for (const id of [account.id, atlas.id]) await service.upsertProvider({ id, enabled: false });
  const providerId = 'automatic';
  await service.upsertProvider({ id: providerId, enabled: true, baseUrl: 'https://automatic.invalid/v1' });
  let healthy = false;
  t.mock.method(globalThis, 'fetch', async () => healthy
    ? Response.json({ data: [{ id: 'gpt-image-2' }] }) : new Response(null, { status: 503 }));
  await service.listModelsWithWarnings();
  assert.ok(service.alternativeCatalog()?.warnings.some(w => w.providerId === providerId && w.code === 'provider_catalog_failed'));
  healthy = true;
  await service.listModelsWithWarnings({ providerId, refresh: true, retry: 'manual' });
  assert.equal(service.alternativeCatalog(), undefined);
  await service.listModelsWithWarnings();
  assert.ok(service.alternativeCatalog()?.models.some(m => m.id === 'gpt-image-2'));
  healthy = false;
  await service.listModelsWithWarnings({ providerId, refresh: true, retry: 'manual' });
  assert.equal(service.alternativeCatalog(), undefined);
});

test('refreshing a single healthy provider discards its older aggregate models', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'opentv-refresh-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(join(dir, 'config.json'));
  for (const id of [account.id, atlas.id]) await service.upsertProvider({ id, enabled: false });
  const providerId = 'single';
  await service.upsertProvider({ id: providerId, enabled: true, baseUrl: 'https://single.invalid/v1' });
  let id = 'gpt-image-1';
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [{ id }] }));
  await service.listModelsWithWarnings();
  assert.ok(service.alternativeCatalog()?.models.some(m => m.id === id));
  id = 'gpt-image-2';
  await service.listModelsWithWarnings({ providerId, refresh: true });
  assert.equal(service.alternativeCatalog(), undefined);
  assert.ok((await service.listModelsWithWarnings()).models.some(m => m.id === id));
});

test('same-provider edit suggestions explain a model restriction in both languages', () => {
  const [gpt] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
    readCompatibleCatalog([{ id: 'gpt-image-2' }]));
  const advice = compatibleModelAdvice(denied, relay, { ...request, data: { mode: 'image-to-image' } },
    { ...catalog, models: [cloud, gpt] })!;
  assert.equal(advice.alternatives?.[0].providerId, relay.id);
  const copy = bilingualModelAdvice(advice, relay);
  assert.match(copy, /当前模型不支持参考图编辑。可改用 Studio 的 gpt-image-2/);
  assert.match(copy, /This model does not support reference image editing. Try gpt-image-2 from Studio/);
  assert.doesNotMatch(copy, /计费|billing|billed/);
});

test('OpenAI video suggestions preserve explicit extra parameters including a zero seed', () => {
  const [clip] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
    readCompatibleCatalog([{ id: 'clip', modality: 'video' }]));
  assert.equal(clip.compatible?.protocol, 'openai-videos');
  const options = { ...catalog, models: [clip], providers: [{ ...relay, hasApiKey: true }] };
  const data = { mode: 'text-to-video', prompt: 'Rain' };
  assert.equal(findModelAlternatives({ modality: 'video', data }, options).length, 1);
  for (const patch of [{ seed: 0 }, { negativePrompt: 'sun' }]) {
    assert.deepEqual(findModelAlternatives({ modality: 'video', data: { ...data, ...patch } }, options), []);
  }
});

for (const mode of ['text-to-sfx', 'text-to-music']) {
  test(mode + ' suggestions honor declared durations', () => {
    const audio: ModelDescriptor = { ...cloud, id: 'opendesign:audio', modality: 'audio',
      categories: [mode.toUpperCase()], capabilities: { durations: [5, 10] } };
    const options = { ...catalog, models: [audio] };
    const data = { mode, prompt: 'Rain', durationSec: 5 };
    assert.equal(findModelAlternatives({ modality: 'audio', data }, options).length, 1);
    assert.deepEqual(findModelAlternatives({ modality: 'audio', data: { ...data, durationSec: 6 } }, options), []);
  });
}

test('same-provider suggestions prefer the most recent usable take and otherwise keep catalog order', () => {
  const next = { ...edit, id: 'doubao-seedream-4-0' };
  const options = { ...catalog, models: [cloud, edit, next], preferredModelId: cloud.id };
  const data = { ...request.data, model: limited.id, providerId: ark.id };
  const recent = { id: 'recent', createdAt: '', prompt: 'Lake', modelId: next.id, providerId: ark.id };
  const takeHistory = [recent, { ...recent, id: 'other', providerId: account.id, modelId: cloud.id }];
  assert.equal(findModelAlternatives({ ...request, data: { ...data, takeHistory } }, options)[0].id, next.id);
  assert.equal(findModelAlternatives({ ...request, data }, options)[0].id, edit.id);
});

test('switching away from an upscaler clears only an implicit scale', () => {
  const node = { ...imageNode, data: { ...imageNode.data, model: 'atlascloud/image-upscaler', mode: 'upscale', outscale: 2 } };
  const patch = { model: edit.id, providerId: ark.id };
  assert.equal(upscalePatch(node, { ...patch, outscale: 4 }).outscale, 4);
  assert.equal(upscalePatch(node, patch).outscale, undefined);
});

test('a late aggregate request cannot restore a catalog superseded by a provider refresh', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'opentv-race-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = new ProviderService(join(dir, 'config.json'));
  for (const id of [account.id, atlas.id]) await service.upsertProvider({ id, enabled: false });
  for (const id of ['changed', 'delayed']) {
    await service.upsertProvider({ id, enabled: true, baseUrl: 'https://' + id + '.invalid/v1' });
  }
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let id = 'gpt-image-1';
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    if (String(url).includes('delayed.invalid')) {
      started.resolve();
      await release.promise;
      return Response.json({ data: [] });
    }
    return Response.json({ data: [{ id }] });
  });
  const pending = service.listModelsWithWarnings();
  await started.promise;
  try {
    await service.listModelsWithWarnings({ providerId: 'changed' });
    id = 'gpt-image-2';
    await service.listModelsWithWarnings({ providerId: 'changed', refresh: true });
  } finally {
    release.resolve();
  }
  await pending;
  assert.equal(service.alternativeCatalog(), undefined);
  assert.ok((await service.listModelsWithWarnings()).models.some(m => m.id === id));
});

for (const [label, patch] of [
  ['a zero seed', { seed: 0 }],
  ['a negative prompt', { negativePrompt: 'fog' }],
  ['automatic framing', { aspectRatio: 'auto' }],
  ['a 1001-character prompt', { prompt: 'x'.repeat(1001) }],
] as const) {
  test('Runway video advice rejects ' + label, () => {
    const channel = { ...relay, id: 'frames', baseUrl: 'https://api.dev.runwayml.com/v1', hasApiKey: true };
    const [model] = compatibleCatalog({ providerId: channel.id, baseUrl: channel.baseUrl },
      readCompatibleCatalog([{ id: 'veo3.1' }]));
    assert.equal(model.compatible?.protocol, 'runway-video');
    const options = { providers: [channel], models: [model], signedIn: false };
    const valid: AlternativeRequest = { modality: 'video', firstFrame: true, lastFrame: true, images: 2,
      data: { mode: 'first-last-frame', durationSec: 4, aspectRatio: '16:9', prompt: 'x'.repeat(1000) } };
    assert.equal(findModelAlternatives(valid, options)[0]?.id, model.id);
    assert.deepEqual(findModelAlternatives({ ...valid, data: { ...valid.data, ...patch } }, options), []);
  });
}

for (const [label, patch] of [
  ['a negative prompt', { negativePrompt: 'fog' }],
  ['an unsafe seed', { seed: Number.MAX_SAFE_INTEGER + 1 }],
] as const) {
  test('Agnes video advice rejects ' + label, () => {
    const channel = { ...relay, id: 'agnes', baseUrl: 'https://api.agnes-ai.cn/v1', hasApiKey: true };
    const [model] = compatibleCatalog({ providerId: channel.id, baseUrl: channel.baseUrl },
      readCompatibleCatalog([{ id: 'agnes-video-2.5' }]));
    assert.equal(model.compatible?.protocol, 'agnes-video');
    const options = { providers: [channel], models: [model], signedIn: false };
    const valid: AlternativeRequest = { modality: 'video',
      data: { mode: 'text-to-video', prompt: 'Lake', aspectRatio: 'auto', seed: Number.MAX_SAFE_INTEGER } };
    assert.equal(findModelAlternatives(valid, options)[0]?.id, model.id);
    assert.deepEqual(findModelAlternatives({ ...valid, data: { ...valid.data, ...patch } }, options), []);
  });
}

test('locked graph reports can suggest video models when the project supplies entities', async () => {
  const channel = { ...relay, hasApiKey: true };
  const video: ModelDescriptor = { ...cloud, id: 'opendesign:happywan', modality: 'video', categories: ['TEXT-TO-VIDEO'] };
  const node: CanvasNode = { ...imageNode, type: 'video', data: { ...imageNode.data,
    nodeType: 'video', mode: 'text-to-video', providerId: channel.id, model: unsupported.id } };
  const service = {
    listProviders: async () => [channel, account], getAccountStatus: async () => ({ signedIn: true }),
    getUserSettings: async () => ({}), listModelsWithWarnings: async () => ({ models: [video], warnings: [] }),
    alternativeCatalog: () => ({ models: [video, unsupported], warnings: [] }),
    mediaCatalog: async () => () => ({ model: unsupported.id, providerId: channel.id, entry: unsupported }),
  } as unknown as ProviderService;
  const graph = await loadGraphModels(service, [node.data]);
  const canvas = { nodes: [node], edges: [], consistencyLock: { locked: true, characterIds: [] } };
  assert.equal(graph?.report([node], canvas).blockedNodes?.[0].alternatives, undefined);
  const blocked = graph?.report([node], canvas, { aspectRatio: '16:9', entities: [] }).blockedNodes?.[0];
  assert.equal(blocked?.failure?.code, 'missing_endpoint');
  assert.equal(blocked.alternatives?.[0].id, video.id);
});

test('disabled image suggestions keep the requested modality when a text model shares the same ID', () => {
  const [image] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! },
    readCompatibleCatalog([{ id: 'gpt-image-2' }]));
  const text: ModelDescriptor = { ...image, modality: 'text', displayName: 'Omni Text', categories: ['TEXT'],
    compatible: { source: 'manual', protocol: 'chat-completions', declared: {} } };
  const node = { ...imageNode, data: { ...imageNode.data, model: disabled.id, providerId: relay.id, mode: 'text-to-image' } };
  const result = evaluateCanvasNodeAvailability({
    node, models: [disabled, text, image], providers: [relay], accountStatus: null, modelsLoaded: true,
    modelsStatus: 'ready', modelWarnings: [], isZh: false,
  });
  assert.equal(result.ready, false);
  assert.equal(result.failure?.code, 'disabled');
  assert.equal(result.suggestedModel, image);
});

const referenceChannels = [
  { ...relay, id: 'runway-refs', baseUrl: 'https://api.dev.runwayml.com/v1', hasApiKey: true },
  { ...relay, id: 'router-refs', baseUrl: 'https://openrouter.ai/api/v1', hasApiKey: true },
];
const referenceIds = ['seedance2', 'bytedance/seedance-2.0'];
const referenceModels = referenceChannels.flatMap(({ id, baseUrl }, i) =>
  compatibleCatalog({ providerId: id, baseUrl }, readCompatibleCatalog([{ id: referenceIds[i] }])));
const referenceRequest = { modality: 'video', images: 1, data: { mode: 'reference-to-video' } } as const;

test('external reference links require a compatible model even with a usable image', () => {
  const legacy = { ...cloud, id: 'opendesign:reference', modality: 'video' as const, categories: ['REFERENCE-TO-VIDEO'], supportsReferenceImages: true };
  const choices = { providers: [account, ...referenceChannels], models: [legacy, ...referenceModels], signedIn: true };
  const link = { kind: 'video' as const, url: 'https://cdn.example/sea.mp4' };
  const linked = { ...referenceRequest, data: { ...referenceRequest.data, referenceLinks: [link] } };
  const ids = (req: AlternativeRequest) => findModelAlternatives(req, choices).map(model => model.id);
  assert.deepEqual(ids(referenceRequest), [legacy.id, ...referenceIds]);
  assert.deepEqual(ids(linked), referenceIds);
  assert.deepEqual(ids({ ...linked, images: 0 }), referenceIds);
  assert.deepEqual(ids({ ...linked, videos: 1 }), ['seedance2']);
  const audioOnly = { ...linked, images: 0, data: { ...linked.data, referenceLinks: [{ ...link, kind: 'audio' as const }] } };
  assert.deepEqual(ids(audioOnly), referenceIds);
  const noImages = { ...referenceModels[0], supportsReferenceImages: false,
    capabilities: { ...referenceModels[0].capabilities, maxInputImages: 0 } };
  assert.equal(findModelAlternatives(audioOnly, { ...choices, models: [noImages] }).length, 1);
  assert.deepEqual(findModelAlternatives(linked, { ...choices, models: [noImages] }), []);
  assert.deepEqual(ids({ ...linked, videos: 3 }), []);
  assert.deepEqual(ids({ ...linked, data: { ...linked.data, referenceLinks: [{ ...link, url: 'invalid' }] } }), []);
});

test('Seedance alternatives respect negative prompts, explicit seeds and supported aspect ratios', () => {
  const ids = (settings: AlternativeRequest['data']) => findModelAlternatives({
    ...referenceRequest, data: { ...referenceRequest.data, ...settings },
  }, { providers: referenceChannels, models: referenceModels, signedIn: false }).map(model => model.id);
  assert.deepEqual(ids({ aspectRatio: '16:9' }), referenceIds);
  for (const option of [{ negativePrompt: 'blur' }, { seed: 0 }, { aspectRatio: 'auto' }, { aspectRatio: '3:2' }] as const) {
    assert.deepEqual(ids(option), [], JSON.stringify(option));
  }
});
