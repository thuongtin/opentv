import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compatibleImageSpec } from '../shared/ark-image.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import type { CanvasDocument, CanvasNode, ProviderConfig } from '../shared/types.ts';
import { dockSpecChoices, reconcileDockSelection } from '../web/src/components/canvas/dockSpecChoices.ts';
import { resolveNodeModeSwitchPatch } from '../web/src/components/canvas/nodeModeSelection.ts';

const relay = { providerId: 'relay', baseUrl: 'https://relay.invalid/v1' };
const providers: ProviderConfig[] = [{ ...relay, id: relay.providerId, kind: 'openai-compatible', enabled: true, name: 'Relay', hasApiKey: true }];
const [previous, target] = compatibleCatalog(relay, readCompatibleCatalog([
  { id: 'other-image', capabilities: { modality: 'image', image_edits: false } },
  { id: 'gpt-image-2', capabilities: { profiles: {
    generations: { profiles: [{ aspect_ratio: '1:1', resolution: '1K' }, { aspect_ratio: '16:9', resolution: '1K' }] },
    edits: { profiles: [{ aspect_ratio: '16:9', resolution: '2K' }] },
  } } },
]));
const shot: CanvasNode = {
  id: 'shot', type: 'image', position: { x: 0, y: 0 },
  data: { nodeType: 'image', label: 'Shot', status: 'idle', model: target.id, providerId: target.providerId,
    mode: 'text-to-image', aspectRatio: '1:1', resolution: '1K' },
};
const source = { ...shot, id: 'source' };
const canvas = { nodes: [shot, source], edges: [{ id: 'ref', source: source.id, target: shot.id }] } as CanvasDocument;

test('a model switch with a connected image fixes both settings, connecting alone keeps both', () => {
  assert.deepEqual(reconcileDockSelection(shot, target, target, shot.data, canvas), {});
  const patch = reconcileDockSelection(shot, target, previous, shot.data, canvas);
  assert.deepEqual(patch, { aspectRatio: '16:9', resolution: '2K' });
  assert.equal(compatibleImageSpec(relay.providerId, relay.baseUrl, target, { ...shot.data, ...patch }, 1).size, '2816x1584');
});

test('switching from Seedream 5 to 3 replaces a wide-only ratio and its tier together', () => {
  const ark = { providerId: 'volcengine-ark', baseUrl: 'https://ark.invalid/v3' };
  const [modern, legacy] = compatibleCatalog(ark, readCompatibleCatalog([
    { id: 'doubao-seedream-5-0-pro' }, { id: 'doubao-seedream-3-0-t2i' },
  ]));
  const data = { ...shot.data, aspectRatio: '9:21' as const, resolution: '2K' };
  const node = { ...shot, data };
  assert.deepEqual(reconcileDockSelection(node, legacy, legacy), {});
  const patch = reconcileDockSelection(node, legacy, modern);
  assert.equal(patch.resolution, '1K');
  assert.ok(patch.aspectRatio && patch.aspectRatio !== 'auto');
  assert.ok(compatibleImageSpec(ark.providerId, ark.baseUrl, legacy, { ...data, ...patch }, 0).size);
});

const switchMode = (nodeData: CanvasNode['data'], modeId: string, graph?: CanvasDocument) =>
  resolveNodeModeSwitchPatch({
    nodeType: 'image', nodeId: shot.id, nodeData, modeId, canvas: graph,
    models: [previous, target], providers, accountStatus: null,
  });

test('the mode picker reconciles the target edit tier even when the model stays the same', () => {
  assert.deepEqual(switchMode({ ...shot.data, aspectRatio: '16:9' }, 'image-to-image'),
    { mode: 'image-to-image', resolution: '2K' });
  assert.deepEqual(switchMode({ ...shot.data, mode: 'image-to-image', resolution: '2K' }, 'text-to-image'),
    { mode: 'text-to-image', resolution: '1K' });
});

test('the mode picker reconciles both fields when it automatically replaces a generation-only model', () => {
  const patch = switchMode({ ...shot.data, model: previous.id }, 'image-to-image');
  assert.deepEqual(patch, { mode: 'image-to-image', model: target.id, providerId: target.providerId,
    aspectRatio: '16:9', resolution: '2K' });
});

test('selecting text-to-image with a connected source still uses edit profiles', () => {
  const patch = switchMode({ ...shot.data, mode: 'image-to-image', resolution: undefined }, 'text-to-image', canvas);
  assert.deepEqual(patch, { mode: 'text-to-image', aspectRatio: '16:9', resolution: '2K' });
});

test('project framing drives missing ratios and legacy adaptive never shows an unused tier', () => {
  const node = { ...shot, data: { ...shot.data, aspectRatio: undefined } };
  assert.equal(dockSpecChoices(node, target, undefined, undefined, 'auto').autoSize, true);
  assert.deepEqual(dockSpecChoices(node, target, canvas, undefined, '16:9').allowedResolutions, ['2K']);
  const legacy = structuredClone(shot);
  Object.assign(legacy.data, { aspectRatio: 'adaptive' });
  assert.deepEqual(dockSpecChoices(legacy, target).allowedResolutions, []);
});

test('empty generic constraints do not disable GPT routes or override explicit empty profiles', () => {
  const customModels = [{ ...target, capabilities: { resolutions: [], aspectRatios: [] } }];
  const [entry] = compatibleCatalog({ ...relay, customModels }, readCompatibleCatalog([{ id: target.id,
    capabilities: { profiles: { edits: { profiles: [] } } } }]));
  assert.deepEqual(entry.supportedModes, ['text-to-image']);
});

test('manual defaults and profile tiers compare trimmed canonical values on both routes', () => {
  const profile = { aspectRatio: '16:9', resolution: ' 2k ' };
  const customModels = [{ ...target, compatible: undefined, capabilities: {
    imageProfiles: [profile], imageEditProfiles: [profile], defaultImageProfile: profile,
    defaultImageEditProfile: { ...profile, resolution: '4K' },
  } }];
  const [entry] = compatibleCatalog({ ...relay, customModels }, readCompatibleCatalog([{ id: target.id }]));
  for (const count of [0, 1]) {
    assert.equal(compatibleImageSpec(relay.providerId, relay.baseUrl, entry, { aspectRatio: '16:9' }, count).size, '2816x1584');
  }
});

test('a locked character uses the edit profile when switching providers with the same model ID', () => {
  const graph = { ...canvas, edges: [], consistencyLock: { locked: true, characterIds: ['actor'] } };
  const entities = [{ id: 'actor', kind: 'character' as const, name: 'Actor', description: '', visualPrompt: '', refAssetPath: 'actor.png' }];
  const patch = reconcileDockSelection(shot, target, { ...target, providerId: 'other' }, shot.data, graph, entities);
  assert.deepEqual(patch, { aspectRatio: '16:9', resolution: '2K' });
  assert.deepEqual(reconcileDockSelection(shot, target, target, shot.data, graph, entities), {});
});

test('unspecified edit tier follows the edit default independently of the generation default', () => {
  const aspectRatio = '16:9';
  const [entry] = compatibleCatalog({ ...relay, customModels: [{
    ...target, compatible: undefined, capabilities: { defaultImageProfile: { aspectRatio, resolution: '4K' },
      defaultImageEditProfile: { aspectRatio, resolution: ' 2k ' } },
  }] }, readCompatibleCatalog([{ id: target.id }]));
  const node = { ...shot, data: { ...shot.data, aspectRatio: '16:9' as const, resolution: undefined } };
  assert.equal(dockSpecChoices(node, entry).displayData.resolution, '4K');
  assert.equal(dockSpecChoices(node, entry, canvas).displayData.resolution, '2K');
  assert.deepEqual(reconcileDockSelection(node, entry, previous, node.data, canvas), { resolution: '2K' });
  assert.deepEqual(reconcileDockSelection(node, entry, entry, node.data, canvas), {});
});

test('bad image requests never expose a partially valid edit payload', () => {
  const params = { aspectRatio: '16:9', resolution: '1K', background: 'transparent' };
  const bad = compatibleImageSpec(relay.providerId, relay.baseUrl, target, params, 1);
  assert.deepEqual(bad, { error: 'gpt-image-2 does not support 16:9 1K for edits.' });
  assert.match(compatibleImageSpec(relay.providerId, relay.baseUrl, target, { background: 'unknown' }, 0).error ?? '', /Invalid image background/);
});
