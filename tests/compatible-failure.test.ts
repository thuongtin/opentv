import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGraphModels } from '../server/projects/account-models.ts';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lockedProvider } from '../server/providers/desktop-secrets.ts';
import { ProviderService } from '../server/providers/store.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { compatibleFailure } from '../shared/compatible-failure.ts';
import { matchMedia, type MediaRequest } from '../shared/media-model.ts';
import { validateCanvasNodeInputs } from '../shared/node-validation.ts';
import type { CanvasNode, ModelDescriptor, ProviderConfig } from '../shared/types.ts';
import { needsProviderSetupForNode } from '../web/src/utils/providerReadiness.ts';
import { evaluateCanvasNodeAvailability } from '../web/src/components/canvas/nodeModelAvailability.ts';

const relay: ProviderConfig = {
  kind: 'openai-compatible', id: 'studio', name: 'Studio', hasApiKey: true, baseUrl: 'https://studio.invalid/v1', enabled: true,
};
const [claimed, protocol, denied, known, limited, disabled, video] = compatibleCatalog({
  providerId: relay.id, baseUrl: relay.baseUrl!,
}, readCompatibleCatalog([
  { id: 'alias', modality: 'image', capabilities: { edits: true } },
  { id: 'studio-image', capabilities: { protocol: 'openai-images-edit' } },
  { id: 'off-image', capabilities: { edits: false } },
  { id: 'dall-e-3' },
  { id: 'gpt-image-2', capabilities: { max_input_images: 1 } },
  { id: 'disabled-image', enabled: false },
  { id: 'clip', modality: 'video', capabilities: { protocol: 'ark-video' } },
]));
const image = { id: 'ref', name: 'Lake', kind: 'image' as const, relativePath: 'lake.png', createdAt: '' };
const [manual] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl!, customModels: [{
  id: 'manual-image', name: 'Manual', displayName: 'Manual', providerId: relay.id, providerKind: relay.kind,
  modality: 'image', categories: ['TEXT-TO-IMAGE'], costTier: 'standard',
}] }, new Map());
type Params = Parameters<typeof evaluateCanvasNodeAvailability>[0];

function request(model: ModelDescriptor, mode = 'image-to-image', images = 1): Params {
  const node: CanvasNode = {
    id: 'target', type: model.modality, position: { x: 0, y: 0 },
    data: { label: 'Target', nodeType: model.modality, status: 'idle', providerId: model.providerId, model: model.id,
      mode, inputAssets: Array.from({ length: images }, (_, i) => ({ ...image, id: String(i), relativePath: i + '.png' })) },
  };
  return {
    node, canvas: { id: 'c', projectId: 'p', name: 'Canvas', nodes: [node], edges: [], createdAt: '', updatedAt: '' },
    models: [model], providers: [relay], accountStatus: null, modelsLoaded: true, modelsStatus: 'ready',
    modelWarnings: [], isZh: false,
  };
}

const signedOut = { signedIn: false, mode: 'byok' as const, connectorInstalled: false, checkedAt: '' };
const account: ProviderConfig = { id: 'opendesign-account', kind: 'opendesign-account', name: 'Account', enabled: true };

async function report(params: Params) {
  const service = {
    listProviders: async () => params.providers,
    listModelsWithWarnings: async () => ({ models: params.models, warnings: params.modelWarnings }),
    mediaCatalog: async () => (type: string, input: MediaRequest) => matchMedia(params.models, type, input),
  } as unknown as ProviderService;
  const graph = await loadGraphModels(service, [{ ...params.node.data, type: params.node.type }], { allowFallbackOnly: true });
  assert.ok(graph);
  return graph.report([params.node], params.canvas).blockedNodes?.[0];
}

function checkReason(params: Params, en: RegExp, zh: RegExp, kind = 'model_disabled') {
  for (const isZh of [false, true]) {
    const result = evaluateCanvasNodeAvailability({ ...params, isZh });
    assert.equal(result.ready, false);
    assert.equal(result.kind, kind);
    assert.match(result.reason, isZh ? zh : en);
  }
}

for (const [entry, code, en, zh] of [
  [claimed, 'unconfirmed', /unconfirmed/i, /尚未确认/],
  [protocol, 'unconfirmed', /unconfirmed/i, /尚未确认/],
  [manual, 'missing_endpoint', /available endpoint/, /接口/],
  [known, 'missing_endpoint', /available endpoint/, /接口/],
  [denied, 'editing_unsupported', /does not support reference image editing/, /不支持参考图编辑/],
  [disabled, 'disabled', /selected model is disabled/, /已停用/],
] as const) {
  test(entry.id + ' reports ' + code + ' on the canvas and in projects', async () => {
    const params = request(entry, 'text-to-image');
    checkReason(params, en, zh);
    const issue = await report(params);
    assert.equal(issue?.failure?.code, code);
    assert.match(issue.reason, en);
    assert.match(issue.reason, zh);
  });
}

test('input validation retains the conflict code without trusting a remote edit claim', () => {
  const params = request(claimed, 'text-to-image');
  for (const locale of ['zh-CN', 'en-US'] as const) {
    const issue = validateCanvasNodeInputs(params.canvas, params.node, { models: [claimed], locale });
    assert.equal(issue?.code, 'image_reference_model_conflict');
    assert.match(issue.message, locale === 'zh-CN' ? /尚未确认/ : /unconfirmed/i);
  }
});

test('the image limit is inclusive', async () => {
  const params = request(limited, 'edit', 2);
  params.models = [limited, known];
  checkReason(params, /at most 1 input image/, /最多.*1 张/);
  assert.deepEqual((await report(params))?.failure, { code: 'image_limit', limit: 1 });
  params.node.data.inputAssets?.pop();
  assert.equal(evaluateCanvasNodeAvailability(params).ready, true);
  assert.equal(await report(params), undefined);
});

test('unsupported protocols and disabled models still appear in reports without a source', async () => {
  assert.equal((await report(request(disabled, 'upscale', 0)))?.failure?.code, 'disabled');
  assert.equal((await report(request(video, 'text-to-video', 0)))?.failure?.code, 'missing_endpoint');
});

for (const provider of [
  { ...relay, id: 'openai', enabled: false, hasApiKey: false },
  lockedProvider({ ...relay, hasApiKey: false }, 'KEYCHAIN_UNAVAILABLE'),
  lockedProvider({ ...relay, hasApiKey: false }, 'API_KEY_UNREADABLE'),
  { ...relay, enabled: false, name: '' },
]) {
  const key = !provider.hasApiKey;
  test('empty catalog preserves main gating for ' + (provider.credentialError ?? provider.id), async () => {
    const params = request({ ...limited, providerId: provider.id }, 'text-to-image', 0);
    params.providers = [provider];
    params.models = [];
    for (const accountStatus of [null, signedOut]) {
      assert.equal(evaluateCanvasNodeAvailability({ ...params, accountStatus }).ready, true);
      assert.equal(needsProviderSetupForNode(params.node, accountStatus, params.providers, true, []), !!accountStatus);
      assert.equal(needsProviderSetupForNode(params.node, accountStatus, [provider, { ...relay, id: 'other' }], true, []), false);
    }
    const issue = await report(params);
    assert.equal(issue?.failure?.code, key ? 'missing_key' : 'disabled');
    if (!key) assert.match(issue.reason, /studio.*studio/);
    checkReason({ ...params, providers: [account, provider], accountStatus: { ...signedOut, signedIn: true } },
      key ? /Configure the .* API key/ : /disabled/, key ? /配置 .* API Key/ : /停用/, 'byok_model_unavailable');
  });
}

for (const [row, mode] of [
  [{ id: 'music_v1', task: 'music', protocol: 'elevenlabs-music' }, 'text-to-music'],
  [{ id: 'eleven_text_to_sound_v2' }, 'text-to-sfx'],
  [{ id: 'studio-clip', modality: 'video' }, 'text-to-video'],
] as const) {
  test(mode + ' uses a real credential-gated row and preserves setup and Run decisions', async t => {
    const root = await mkdtemp(join(tmpdir(), 'compatible-media-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const service = new ProviderService(join(root, 'config.json'));
    await service.upsertProvider({ id: account.id, enabled: false });
    await service.upsertProvider({ id: relay.id, name: relay.name, baseUrl: relay.baseUrl, enabled: true });
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [row] }));
    const { models } = await service.listModelsWithWarnings({ providerId: relay.id, refresh: true });
    const entry = models.find(m => m.id === row.id);
    assert.ok(entry && entry.available === false);
    assert.match(entry.disabledReason!, /requires? an API key/);
    const params = request(entry, mode, 0);
    params.providers = (await service.listProviders()).filter(p => p.id === relay.id);
    assert.equal(needsProviderSetupForNode(params.node, signedOut, params.providers, true, models), mode === 'text-to-video');
    for (const signedIn of [false, true]) {
      checkReason({ ...params, accountStatus: { ...signedOut, signedIn } }, /Configure the Studio API key/, /配置 Studio API Key/);
    }
    for (const model of [row.id, relay.id + '/' + row.id]) {
      const data = { ...params.node.data, model };
      const graph = await loadGraphModels(service, [{ ...data, type: params.node.type }]);
      assert.equal(graph?.report([{ ...params.node, data }]).blockedNodes?.[0]?.failure?.code, 'missing_key');
    }
    // The old catalog still blocks on main. Only its explanation changes until the next refresh.
    params.providers = [relay];
    checkReason(params, /catalog.*refresh/i, /目录.*刷新/);
    assert.equal(await report(params), undefined);
    await service.upsertProvider({ id: relay.id, apiKey: 'fixture' });
    params.models = (await service.listModelsWithWarnings({ providerId: relay.id, refresh: true })).models;
    assert.equal(evaluateCanvasNodeAvailability(params).ready, true);
  });
}
test('a failed pinned catalog is reported without retrying or exposing the gateway error', async t => {
  const root = await mkdtemp(join(tmpdir(), 'opentv-catalog-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(join(root, 'config.json'));
  await service.upsertProvider({ id: 'opendesign-account', enabled: false });
  await service.upsertProvider({ id: relay.id, baseUrl: relay.baseUrl, apiKey: 'fixture' });
  const calls = t.mock.method(globalThis, 'fetch', async () => { throw Error('private details'); });
  const params = request(protocol);
  const routing = await loadGraphModels(service, [{ ...params.node.data, type: 'image' }]);
  const issue = routing?.report([params.node], params.canvas).blockedNodes?.[0];
  assert.equal(issue?.failure?.code, 'stale_catalog');
  assert.doesNotMatch(issue!.reason, /private details/);
  assert.equal(calls.mock.callCount(), 1);
});

test('localized disabled reasons preserve the existing canvas suggestion', () => {
  const params = request(disabled, 'text-to-image', 0);
  params.models = [disabled, limited];
  const result = evaluateCanvasNodeAvailability(params);
  assert.equal(result.ready, false);
  assert.equal(result.suggestedModel?.id, limited.id);
  assert.match(result.reason, /selected model is disabled/);
});

test('a stale credential reason never masks the image limit after a key is saved', async () => {
  const stale = { ...limited, providerId: 'openai', available: false, disabledReason: 'OpenAI API key is missing.' };
  const params = request(stale, 'image-to-image', 2);
  params.providers = [{ ...relay, id: stale.providerId }];
  assert.deepEqual((await report(params))?.failure, { code: 'image_limit', limit: 1 });
  params.node.data.inputAssets?.pop();
  assert.equal(await report(params), undefined);
});

test('warnings only affect the matching provider and modality and preserve manual models', async () => {
  const warning = { providerId: relay.id, code: 'provider_catalog_failed' as const, message: 'private gateway detail' };
  const params = request(limited);
  params.modelWarnings = [warning];
  assert.equal(evaluateCanvasNodeAvailability(params).ready, true);
  assert.equal((await report(params))?.failure?.code, 'stale_catalog');
  assert.equal(await report({ ...params, modelWarnings: [{ ...warning, providerId: 'other' }, { ...warning, modality: 'video' }] }), undefined);
  assert.equal(await report({ ...request(manual, 'text-to-image', 0), modelWarnings: [warning] }), undefined);
});

const ark = { ...relay, id: 'volcengine-ark', baseUrl: 'https://ark.cn-beijing.volces.com/api/v3' };
const [seedream, textOnly] = compatibleCatalog({ providerId: ark.id, baseUrl: ark.baseUrl },
  readCompatibleCatalog([{ id: 'doubao-seedream-5-0-pro-260915' }, { id: 'doubao-seedream-3-0-t2i-250415' }]));

test('Seedream upscale rejects a fixed factor and validates output dimensions separately', async () => {
  const params = request(seedream, 'upscale');
  params.providers = [ark];
  Object.assign(params.node.data, { outscale: 2, resolution: '2K' });
  assert.deepEqual((await report(params))?.failure, { code: 'unsupported_scale', scale: 2 });
  checkReason(params, /2×/, /2 倍/);
  delete params.node.data.outscale;
  assert.equal(await report(params), undefined);
  params.node.data.resolution = '4K';
  assert.equal((await report(params))?.failure?.code, 'unsupported_spec');
  checkReason(params, /resolution/, /分辨率/);
});

for (const [provider, id] of [
  [ark, 'doubao-seedance-2-5-flash-261115'],
  [{ ...relay, id: 'agnes', baseUrl: 'https://api.agnes-ai.cn/v1' }, 'agnes-video-2.5-flash'],
] as const) {
  test('pinned ' + provider.id + ' video keeps its restrictions during failed discovery', async () => {
    const [entry] = compatibleCatalog({ providerId: provider.id, baseUrl: provider.baseUrl },
      readCompatibleCatalog([{ id, capabilities: { max_input_images: 1 } }]));
    const params = request(entry, 'text-to-video', 0);
    params.providers = [provider];
    params.modelWarnings = [{ providerId: provider.id, code: 'provider_catalog_failed', message: 'offline' }];
    params.node.data.model = provider.id + '/' + id;
    assert.equal(await report(params), undefined);
    assert.equal((await report({ ...params, models: [{ ...entry, available: false }] }))?.failure?.code, 'disabled');
    params.node.data.mode = 'video-extend';
    assert.equal((await report(params))?.failure?.code, 'missing_endpoint');
  });
}

test('project reports count reference images for compatible video only in reference mode', async () => {
  const [entry] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! }, readCompatibleCatalog([
    { id: 'clip', modality: 'video', capabilities: { reference_images: true, max_reference_images: 1 } },
  ]));
  const params = request(entry, 'reference-to-video', 2);
  assert.deepEqual((await report(params))?.failure, { code: 'image_limit', limit: 1 });
  params.node.data.mode = 'text-to-video';
  assert.equal(await report(params), undefined);
});

test('an unwired edit still reports an unsupported endpoint or explicit restriction', async () => {
  for (const [model, provider, code] of [
    [denied, relay, 'editing_unsupported'], [known, relay, 'missing_endpoint'], [textOnly, ark, 'editing_unsupported'],
  ] as const) {
    const params = request(model, 'image-to-image', 0);
    params.providers = [provider];
    assert.equal((await report(params))?.failure?.code, code);
    if (code === 'missing_endpoint') checkReason(params, /endpoint/, /接口/);
    else checkReason(params, /does not support reference image editing/, /不支持参考图编辑/);
  }
  const unwired = request(limited, 'image-to-image', 0);
  assert.equal(evaluateCanvasNodeAvailability(unwired).ready, true);
  assert.equal(await report(unwired), undefined);
  assert.equal(compatibleFailure({
    provider: relay, model: limited, modality: 'image', data: unwired.node.data, images: 0, warnings: [],
  })?.code, 'missing_source');
  assert.match(validateCanvasNodeInputs(unwired.canvas, unwired.node)!.code, /missing_source/);
});

for (const mode of ['image-to-image', 'upscale']) {
  test('an unwired Seedream ' + mode + ' checks resolution before requesting an image', async () => {
    const params = request(seedream, mode, 0);
    params.providers = [ark];
    params.node.data.resolution = '4K';
    checkReason(params, /resolution/, /分辨率/);
    assert.equal((await report(params))?.failure?.code, 'unsupported_spec');
    params.node.data.resolution = '2K';
    assert.equal(evaluateCanvasNodeAvailability(params).ready, true);
    assert.equal(await report(params), undefined);
    assert.match(validateCanvasNodeInputs(params.canvas, params.node)!.code, /missing_source/);
  });
}

for (const refresh of ['global', 'provider']) {
  test(refresh + ' refresh failures preserve known restrictions on retained catalog rows', async () => {
    for (const [entry, count, code, en, zh] of [
      [limited, 2, 'image_limit', /at most 1 input image/, /最多.*1 张/],
      [denied, 1, 'editing_unsupported', /does not support reference image editing/, /不支持参考图编辑/],
      [known, 1, 'missing_endpoint', /endpoint/, /接口/],
      [disabled, 0, 'disabled', /disabled/, /已停用/],
      [seedream, 1, 'unsupported_spec', /resolution/, /分辨率/],
    ] as const) {
      const params = request(entry, count ? 'image-to-image' : 'text-to-image', count);
      if (entry === seedream) {
        params.providers = [ark];
        params.node.data.resolution = '4K';
      }
      if (refresh === 'global') params.modelsStatus = 'error';
      else params.modelWarnings = [{ providerId: entry.providerId, code: 'provider_catalog_failed', message: 'offline' }];
      checkReason(params, en, zh);
      assert.equal((await report(params))?.failure?.code, code);
    }
  });
}

for (const [modality, id] of [['image', 'gpt-image-2'], ['video', 'sora-2']] as const) {
  test('a disabled relay row cannot shadow the signed-in account for a bare ' + modality + ' model', async t => {
    const root = await mkdtemp(join(tmpdir(), 'compatible-account-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const service = new ProviderService(join(root, 'config.json'));
    await service.upsertProvider({ id: account.id, enabled: true });
    await service.upsertProvider({ id: relay.id, baseUrl: relay.baseUrl, apiKey: 'fixture' });
    t.mock.method(service, 'getAccountStatus', async () => ({
      mode: 'opendesign', signedIn: true, connectorInstalled: true, checkedAt: '2026-12-20T00:00:00.000Z',
    }));
    const cloud: ModelDescriptor = {
      id: 'opendesign:' + id, providerId: account.id, providerKind: account.kind, name: id, displayName: id,
      modality, categories: [modality === 'image' ? 'TEXT-TO-IMAGE' : 'TEXT-TO-VIDEO'], costTier: 'standard',
    };
    t.mock.method(service, 'listModelsWithWarnings', async () => ({ models: [cloud], warnings: [] }));
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [{ id, modality, enabled: false }] }));
    const params = request(cloud, 'text-to-' + modality, 0);
    const { node, canvas } = params;
    node.data.model = id;
    delete node.data.providerId;
    const graph = await loadGraphModels(service, [{ ...node.data, type: modality }]);
    assert.ok(graph);
    const issue = () => graph.report([node], canvas).blockedNodes?.[0];
    assert.equal(issue(), undefined);
    node.data.providerId = relay.id;
    assert.equal(issue()?.failure?.code, 'disabled');
    delete node.data.providerId;
    node.data.model = relay.id + '/' + id;
    assert.equal(issue()?.failure?.code, 'disabled');
  });
}

test('an unsupported upscale endpoint takes priority over the default factor and missing source', async () => {
  for (const count of [1, 0]) {
    const params = request(limited, 'upscale', count);
    params.node.data.outscale = 2;
    checkReason(params, /endpoint/, /接口/);
    assert.equal((await report(params))?.failure?.code, 'missing_endpoint');
  }
});

test('only a supported upscale endpoint can report a one-image limit', async () => {
  for (const [model, provider] of [[limited, relay], [textOnly, ark], [seedream, ark]] as const) {
    const params = request(model, 'upscale', 2);
    params.providers = [provider];
    if (model === seedream) {
      assert.deepEqual((await report(params))?.failure, { code: 'image_limit', limit: 1 });
      checkReason(params, /at most 1 input image/, /最多.*1 张/);
    } else {
      assert.equal((await report(params))?.failure?.code, 'missing_endpoint');
      checkReason(params, /endpoint/, /接口/);
    }
  }
});

for (const [mode, disabledRow, unsupportedRow] of [
  ['text-to-video', { id: 'movie', modality: 'video', enabled: false },
    { id: 'ark-clip', modality: 'video', capabilities: { protocol: 'ark-video' } }],
  ['text-to-music', { id: 'music_v1', task: 'music', protocol: 'elevenlabs-music', enabled: false },
    { id: 'music_v2', task: 'speech', protocol: 'elevenlabs-music' }],
  ['text-to-sfx', { id: 'eleven_text_to_sound_v2', enabled: false },
    { id: 'eleven_text_to_sound_v1', task: 'speech', protocol: 'elevenlabs-sfx' }],
] as const) {
  test(mode + ' on a keyless relay reports model restrictions before credentials', async t => {
    const root = await mkdtemp(join(tmpdir(), 'compatible-keyless-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const service = new ProviderService(join(root, 'config.json'));
    await service.upsertProvider({ id: account.id, enabled: false });
    await service.upsertProvider({ id: relay.id, name: relay.name, baseUrl: relay.baseUrl, enabled: true });
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [disabledRow, unsupportedRow] }));
    const { models } = await service.listModelsWithWarnings({ providerId: relay.id, refresh: true });
    const providers = (await service.listProviders()).filter(p => p.id === relay.id);
    assert.ok(providers[0].enabled && !providers[0].hasApiKey);
    for (const [id, code] of [[disabledRow.id, 'disabled'], [unsupportedRow.id, 'missing_endpoint']] as const) {
      const entry = models.find(m => m.id === id);
      assert.ok(entry && entry.available === false);
      if (code === 'disabled') assert.equal(entry.compatible?.declared.available, false);
      else assert.equal(entry.compatible?.protocol, 'unsupported');
      const params = { ...request(entry, mode, 0), providers, models, accountStatus: signedOut };
      const { node, canvas } = params;
      const graph = await loadGraphModels(service, [{ ...node.data, type: node.type }]);
      const issue = graph?.report([node], canvas).blockedNodes?.[0];
      assert.equal(issue?.failure?.code, code);
      if (code === 'disabled') checkReason(params, /disabled/, /已停用/);
      else checkReason(params, /endpoint/, /接口/);
    }
  });
}

test('an unwired Seedream upscale checks the custom scale list before asking for a source', async () => {
  const [entry] = compatibleCatalog({ providerId: ark.id, baseUrl: ark.baseUrl, customModels: [{
    id: seedream.id, name: seedream.name, displayName: seedream.displayName, modality: 'image',
    providerId: ark.id, providerKind: ark.kind, costTier: 'standard', categories: ['IMAGE-UPSCALE'],
    capabilities: { outscales: [2, 4] },
  }] }, new Map());
  assert.ok(entry.supportedModes?.includes('upscale'));
  const params = request(entry, 'upscale', 0);
  params.providers = [ark];
  Object.assign(params.node.data, { resolution: '2K', outscale: 8 });
  assert.deepEqual((await report(params))?.failure, { code: 'unsupported_scale', scale: 8 });
  checkReason(params, /8×/, /8 倍/);
  // Seedream's sender accepts output dimensions only, even when a saved model lists a factor.
  params.node.data.outscale = 4;
  assert.deepEqual((await report(params))?.failure, { code: 'unsupported_scale', scale: 4 });
  delete params.node.data.outscale;
  assert.equal(await report(params), undefined);
  assert.equal(compatibleFailure({
    provider: ark, model: entry, modality: 'image', data: params.node.data, images: 0, warnings: [],
  })?.code, 'missing_source');
});

test('OpenAI video references use the resolved one-image limit when discovery omits a maximum', async () => {
  const [entry] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl! }, readCompatibleCatalog([
    { id: 'clip', modality: 'video', capabilities: { reference_images: true } },
  ]));
  assert.equal(entry.compatible?.protocol, 'openai-videos');
  assert.equal(entry.compatible.declared.maxInputImages, undefined);
  assert.equal(entry.capabilities?.maxInputImages, 1);
  const params = request(entry, 'reference-to-video', 2);
  assert.deepEqual((await report(params))?.failure, { code: 'image_limit', limit: 1 });
  params.node.data.inputAssets?.pop();
  assert.equal(await report(params), undefined);
});

test('a keyless video needs credentials only after a conflicting protocol is ruled out', async () => {
  const params = request(video, 'text-to-video', 0);
  params.providers = [{ ...relay, hasApiKey: false }];
  assert.equal(video.compatible?.protocol, 'unsupported');
  checkReason(params, /endpoint/, /接口/);
  assert.equal((await report(params))?.failure?.code, 'missing_endpoint');
  params.models = [];
  assert.equal((await report(params))?.failure?.code, 'missing_key');
});
