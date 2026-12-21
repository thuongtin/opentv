import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadGraphModels } from '../server/projects/account-models.ts';
import { createWorkflowProviderAdapter, ModelUnavailableError, type ProviderService } from '../server/providers/store.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { maskDestination } from '../shared/image-mask.ts';
import type { AspectRatio, CanvasDocument, CanvasNode, ModelCatalogWarning, ModelDescriptor, ProviderConfig } from '../shared/types.ts';
import { compatibleCanvasBlock } from '../web/src/components/canvas/compatibleModelAdvice.ts';
import { evaluateCanvasNodeAvailability } from '../web/src/components/canvas/nodeModelAvailability.ts';

const relay = { id: 'studio', name: 'Studio', kind: 'openai-compatible' as const, enabled: true,
  hasApiKey: true, baseUrl: 'https://studio.invalid/v1' };
const ark = { ...relay, id: 'ark-west', baseUrl: 'https://ark.invalid/v1' };
const runway = { ...relay, id: 'frames', baseUrl: 'https://api.dev.runwayml.com/v1' };
const agnes = { ...relay, id: 'agnes', baseUrl: 'https://api.agnes-ai.cn/v1' };
const providers = [relay, ark, runway, agnes];
const [gpt, otherGpt, clip] = compatibleCatalog({ providerId: relay.id, baseUrl: relay.baseUrl }, readCompatibleCatalog([
  { id: 'gpt-image-2', capabilities: { max_input_images: 1 } }, { id: 'gpt-image-2.6' },
  { id: 'clip', modality: 'video', protocol: 'ark-video' },
]));
const [textOnly, limited, large] = compatibleCatalog({ providerId: ark.id, baseUrl: ark.baseUrl }, readCompatibleCatalog([
  { id: 'doubao-seedream-3-0-t2i' }, { id: 'doubao-seedream-4-5', capabilities: { max_input_images: 1 } },
  { id: 'doubao-seedream-5-0-lite' },
]));
const [frames] = compatibleCatalog({ providerId: runway.id, baseUrl: runway.baseUrl }, readCompatibleCatalog([{ id: 'veo3.1' }]));
const [preview, square] = compatibleCatalog({ providerId: agnes.id, baseUrl: agnes.baseUrl },
  readCompatibleCatalog([{ id: 'agnes-video-3.0-preview' }, { id: 'agnes-video-2.5' }]));
const refs = ['a', 'b'].map(id => ({ id, name: id, kind: 'image' as const, relativePath: id + '.png', createdAt: '' }));
const characters = refs.map(ref => ({ id: ref.id, name: ref.name, kind: 'character' as const, description: '',
  visualPrompt: '', refAssetPath: ref.relativePath }));

function shot(model: ModelDescriptor, mode: string): CanvasNode {
  return { id: 'shot', type: model.modality, position: { x: 0, y: 0 }, data: {
    model: model.id, providerId: model.providerId, mode, nodeType: model.modality, label: 'Lake', prompt: 'Lake', status: 'idle',
  } };
}

for (const view of ['canvas', 'report']) {
  async function choices(node: CanvasNode, models: ModelDescriptor[], aspectRatio?: AspectRatio, locked = false) {
    const entities = locked ? characters : [];
    const canvas: CanvasDocument = { id: 'c', name: 'Test', projectId: 'p', createdAt: '', updatedAt: '', nodes: [node], edges: [],
      consistencyLock: { locked, characterIds: entities.map(c => c.id) } };
    if (view === 'canvas') {
      const result = evaluateCanvasNodeAvailability({ node, canvas, entities, models, providers, projectAspectRatio: aspectRatio,
        accountStatus: null, modelsLoaded: true, modelsStatus: 'ready', modelWarnings: [], isZh: false });
      assert.equal(result.ready, false);
      return result;
    }
    const graph = await loadGraphModels({
      listProviders: async () => providers,
      listModelsWithWarnings: async () => ({ models, warnings: [] }),
      mediaCatalog: async () => () => ({ model: models[0].id, entry: models[0], providerId: models[0].providerId }),
    } as unknown as ProviderService, [], { allowFallbackOnly: true });
    const result = graph?.report([node], canvas, aspectRatio ? { aspectRatio, entities } : undefined).blockedNodes?.[0];
    assert.ok(result);
    return result;
  }

  test(view + ' never offers a new destination for a route-bound mask', async () => {
    const node = shot(gpt, 'image-to-image');
    node.data.inputAssets = refs;
    const models = [gpt, large, otherGpt];
    assert.equal(maskDestination(ark, large), undefined);
    assert.ok((await choices(node, models)).alternatives?.some(item => item.id === large.id));
    node.data.imageMask = { route: maskDestination(relay, gpt)!.route, relativePath: 'mask.png',
      source: refs[0].relativePath, imageCount: refs.length };
    const blocked = await choices(node, models);
    assert.equal(blocked.failure?.code, 'image_limit');
    assert.equal(blocked.alternatives, undefined);
  });

  test(view + ' rejects Runway frames for a square project and honors a node override', async () => {
    const node = shot(clip, 'first-last-frame');
    node.data.inputAssets = [{ ...refs[0], role: 'first_frame' }, { ...refs[1], role: 'end_frame' }];
    assert.equal((await choices(node, [clip, frames], '9:16')).alternatives?.[0].id, frames.id);
    assert.equal((await choices(node, [clip, frames], '1:1')).alternatives, undefined);
    node.data.aspectRatio = '16:9';
    assert.equal((await choices(node, [clip, frames], '1:1')).alternatives?.[0].id, frames.id);
  });

  test(view + ' excludes landscape-only Agnes from portrait and default projects', async () => {
    const node = shot(clip, 'text-to-video');
    assert.equal((await choices(node, [clip, preview], '16:9')).alternatives?.[0].id, preview.id);
    for (const ratio of ['9:16', undefined] as const) {
      assert.equal((await choices(node, [clip, preview], ratio)).alternatives, undefined);
    }
  });

  test(view + ' resolves the square-only Agnes 1K profile from the project', async () => {
    const node = shot(clip, 'text-to-video');
    node.data.resolution = '1K';
    assert.equal((await choices(node, [clip, square], '9:16')).alternatives, undefined);
    assert.equal((await choices(node, [clip, square], '1:1')).alternatives?.[0].id, square.id);
  });

  test(view + ' counts locked images for each candidate even when the current model ignores them', async () => {
    const node = shot(textOnly, 'text-to-image');
    node.data.resolution = '4K';
    const models = [textOnly, limited, large];
    assert.equal((await choices(node, models, '16:9')).alternatives?.[0].id, limited.id);
    const blocked = await choices(node, models, '16:9', true);
    assert.equal(blocked.failure?.code, 'unsupported_spec');
    assert.deepEqual(blocked.alternatives?.map(m => m.id), [large.id]);
  });

  test(view + ' does not force optional locks onto a text-only candidate', async () => {
    const node = shot(limited, 'text-to-image');
    node.data.resolution = '1K';
    const blocked = await choices(node, [limited, textOnly], '16:9', true);
    assert.equal(blocked.failure?.code, 'image_limit');
    assert.equal(blocked.alternatives?.[0].id, textOnly.id);
    node.data.inputAssets = [refs[0]];
    assert.equal((await choices(node, [limited, textOnly], '16:9', true)).alternatives, undefined);
  });
}

test('workflow validation retains unused consistency paths for the proposed model', async () => {
  const node = shot(textOnly, 'text-to-image');
  node.data.resolution = '4K';
  const adapter = createWorkflowProviderAdapter({
    listModels: () => assert.fail('unexpected discovery'), recoverVideo: () => assert.fail('unexpected dispatch'),
    listProviders: async () => providers, resolveModel: async () => ({ model: textOnly, provider: ark }),
    alternativeCatalog: () => ({ models: [limited, large], warnings: [] }),
  } as unknown as ProviderService);
  await assert.rejects(adapter.validateMediaBindings([node], undefined, new Map([[node.id, {
    imagePaths: [], consistencyImagePaths: refs.map(ref => ref.relativePath),
  }]])), error => {
    assert.ok(error instanceof ModelUnavailableError);
    assert.equal(error.advice?.failure.code, 'unsupported_spec');
    assert.deepEqual(error.alternatives, [large.id]);
    return true;
  });
});

const account: ProviderConfig = { id: 'opendesign-account', name: 'OpenDesign', kind: 'opendesign-account', enabled: true };
async function accountReport(node: CanvasNode, warnings: ModelCatalogWarning[]) {
  const graph = await loadGraphModels({
    listProviders: async () => [account, relay], getAccountStatus: async () => ({ signedIn: true }),
    getUserSettings: async () => ({}), listModelsWithWarnings: async () => ({ models: [], warnings }),
    mediaCatalog: async () => () => ({}),
  } as unknown as ProviderService, [], { allowFallbackOnly: true });
  return graph?.report([node]).blockedNodes?.[0];
}

const unrelated = { providerId: relay.id, code: 'provider_catalog_failed' as const, message: 'Relay offline' };
const text: CanvasNode = { id: 'text', type: 'text', position: { x: 0, y: 0 },
  data: { label: 'Script', nodeType: 'text', status: 'idle', mode: 'llm', model: 'opendesign:missing' } };

test('an unrelated provider failure cannot hide a missing pinned account text model', async () => {
  for (const code of ['text_catalog_failed', 'missing_runtime_key'] as const) {
    assert.equal(await accountReport(text, [{ ...unrelated, providerId: account.id, code }]), undefined);
  }
  const baseline = await accountReport(text, []);
  assert.ok(baseline);
  assert.deepEqual(await accountReport(text, [unrelated]), baseline);
});

test('unrelated discovery warnings do not replace a missing account text requirement', async () => {
  const node = { ...text, data: { ...text.data, model: undefined } };
  const baseline = await accountReport(node, []);
  assert.ok(baseline);
  assert.deepEqual(await accountReport(node, [unrelated]), baseline);
  const warning = { code: 'text_catalog_failed' as const, providerId: account.id, message: 'Account offline' };
  assert.equal((await accountReport(node, [unrelated, warning]))?.reason, warning.message);
});

test('a media failure from a different provider cannot hide a pinned account image', async () => {
  const node = shot(gpt, 'text-to-image');
  Object.assign(node.data, { model: 'opendesign:missing', providerId: account.id });
  const warning = { ...unrelated, code: 'media_catalog_failed' as const };
  assert.equal(await accountReport(node, [{ ...warning, providerId: account.id }]), undefined);
  assert.ok(await accountReport(node, [warning]));
});

const openai = { ...relay, id: 'openai', name: 'OpenAI', baseUrl: 'https://api.openai.com/v1' };
const retained = { ...gpt, providerId: openai.id, available: false, disabledReason: 'OpenAI API key is missing.' };

function lockedInput(model: ModelDescriptor, direct: number, providers: ProviderConfig[]) {
  const node = shot(model, direct ? 'image-to-image' : 'text-to-image');
  node.data.inputAssets = refs.slice(0, direct);
  const entities = characters.slice(direct);
  const canvas: CanvasDocument = { id: 'c', name: 'Test', projectId: 'p', createdAt: '', updatedAt: '', nodes: [node], edges: [],
    consistencyLock: { locked: true, characterIds: entities.map(c => c.id) } };
  return { node, nodeModality: 'image', entities, canvas, providers, models: [model], modelsLoaded: true,
    accountStatus: null, modelWarnings: [], isZh: false } as const;
}

for (const direct of [0, 1]) {
  const counts = direct + ' direct and ' + (2 - direct) + ' locked images';
  test('canvas advice checks ' + counts + ' after saving a key before discovery catches up', () => {
    const input = lockedInput(retained, direct, [openai]);
    const block = compatibleCanvasBlock(input, retained, openai);
    assert.ok(block && 'failure' in block);
    assert.deepEqual(block.failure, { code: 'image_limit', limit: 1 });
    assert.equal(retained.available, false);
  });

  test('project report checks ' + counts + ' on a retained missing-key row', async () => {
    const { node, canvas, entities, providers, models } = lockedInput(retained, direct, [openai]);
    const graph = await loadGraphModels({
      listProviders: async () => providers,
      listModelsWithWarnings: async () => ({ models, warnings: [] }),
      mediaCatalog: async () => () => ({ model: retained.id, entry: retained, providerId: openai.id }),
    } as unknown as ProviderService, [], { allowFallbackOnly: true });
    const issue = graph?.report([node], canvas, { aspectRatio: '16:9', entities }).blockedNodes?.[0];
    assert.deepEqual(issue?.failure, { code: 'image_limit', limit: 1 });
  });
}

test('an absent provider does not opt a direct image into optional locked references', () => {
  const input = lockedInput(gpt, 1, []);
  assert.equal(compatibleCanvasBlock(input, gpt), undefined);
  const block = compatibleCanvasBlock(input, gpt, relay);
  assert.ok(block && 'failure' in block);
  assert.deepEqual(block.failure, { code: 'image_limit', limit: 1 });
});
