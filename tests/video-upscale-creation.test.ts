import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { getQuickSpawnOptions } from '../shared/canvas-quick-spawn.ts';
import { alternativeModelPatch, findModelAlternatives, type AlternativeRequest } from '../shared/model-alternatives.ts';
import { runwayUrl, runwayVideoModel } from '../shared/runway.ts';
import { fluxVideo, validUpscaleSpec, videoUpscaleCapabilities } from '../shared/video-upscale.ts';
import type { ModelDescriptor, ProviderConfig } from '../shared/types.ts';
import { resolveNodeModeSwitchPatch } from '../web/src/components/canvas/nodeModeSelection.ts';
import { canvasFixture, loadUi } from './helpers/agent-context-fixture.ts';

const runway: ProviderConfig = { id: runwayVideoModel.providerId, kind: 'runway', baseUrl: runwayUrl,
  name: 'Runway', enabled: true, hasApiKey: true };
const router: ProviderConfig = { id: 'router', kind: 'openai-compatible', baseUrl: 'https://openrouter.ai/api/v1',
  name: 'Router', enabled: true, hasApiKey: true };
const protocol = 'openrouter-video-upscale';
const flux: ModelDescriptor = {
  ...runwayVideoModel, id: fluxVideo, providerId: router.id, providerKind: router.kind,
  compatible: { source: 'catalog', protocol, declared: { protocol, upscaleRange: [1.5, 3] } },
  capabilities: videoUpscaleCapabilities(fluxVideo, { protocol }, { upscaleRange: [1.5, 3] }),
};
const url = 'https://media.example/clip.mp4';

for (const [model, provider] of [[flux, router], [runwayVideoModel, runway]] as const) {
  test('addNode and video/editor quick spawn initialize ' + model.id, async t => {
    const { store } = await loadUi(t);
    store.setState({ activeProjectId: 'p', activeCanvasId: 'a', canvases: { 'p:a': canvasFixture() },
      providers: [provider], models: [model], saveActiveCanvas: async () => {} });
    const { addNode, getActiveCanvas } = store.getState();
    const link = model.id === fluxVideo;
    const created = addNode('video', { data: { mode: 'upscale' } });
    assert.ok(validUpscaleSpec(model, created.data.resolution, created.data.outscale));
    const direct = addNode('video', { data: { mode: 'upscale', model: model.id, providerId: provider.id,
      outscale: 2.5, resolution: '2k', generateAudio: true, durationSec: 5, batchCount: 3 } });
    assert.deepEqual([direct.data.mode, direct.data.outscale, direct.data.resolution,
      direct.data.batchCount, direct.data.durationSec, direct.data.generateAudio],
      ['upscale', link ? 2.5 : undefined, link ? undefined : '2k', 1, undefined, false]);
    for (const type of ['video', 'editor'] as const) {
      const source = addNode(type);
      const option = getQuickSpawnOptions(type, 'downstream').find(opt => opt.mode === 'upscale');
      assert.ok(option);
      const node = addNode(option.nodeType, { data: { mode: option.mode }, connectFromId: source.id,
        sourceHandle: option.sourceHandle, targetHandle: option.targetHandle });
      assert.equal(node.data.model, model.id);
      assert.equal(node.data.providerId, provider.id);
      assert.ok(validUpscaleSpec(model, node.data.resolution, node.data.outscale));
      assert.deepEqual([node.data.outscale, node.data.resolution, node.data.batchCount, node.data.durationSec, node.data.generateAudio],
        [link ? 2 : undefined, link ? undefined : '720p', 1, undefined, false]);
      const edge = getActiveCanvas().edges.at(-1);
      assert.deepEqual([edge.source, edge.target, edge.targetHandle], [source.id, node.id, 'video']);
    }
    if (link) {
      store.setState({ models: [{ ...model, capabilities: { outscales: [2.5, 3] },
        compatible: { ...model.compatible, declared: { protocol, upscaleRange: [2.5, 3] } } }] });
      assert.equal(addNode('video', { data: { mode: 'upscale' } }).data.outscale, 2.5);
    }
  });
}

function choices(request: Omit<AlternativeRequest, 'modality'>) {
  return findModelAlternatives({ modality: 'video', ...request },
    { providers: [router, runway], models: [flux, runwayVideoModel], signedIn: false }).map(item => item.id);
}

test('FLUX alternatives require a valid URL, factor and no local media', () => {
  const data = { mode: 'upscale', outscale: 2, videoUpscaleUrl: url };
  assert.deepEqual(choices({ data: { mode: 'upscale', outscale: 2 }, videos: 1 }), []);
  assert.deepEqual(choices({ data }), [fluxVideo]);
  assert.deepEqual(choices({ data: { mode: 'upscale', outscale: 2 } }), []);
  assert.deepEqual(choices({ data: { ...data, outscale: 1.75 } }), [fluxVideo]);
  for (const extra of [{ videos: 1 }, { images: 1 }, { audio: 1 }]) assert.deepEqual(choices({ data, ...extra }), []);
  for (const patch of [{ videoUpscaleUrl: 'http://media.example/clip.mp4' }, { outscale: 4 }, { resolution: '720p' }]) {
    assert.deepEqual(choices({ data: { ...data, ...patch } }), []);
  }
});

test('Magnific alternatives require one local video and a supported resolution without a factor', () => {
  const data = { mode: 'upscale', resolution: '720p' };
  assert.deepEqual(choices({ data, videos: 1 }), [runwayVideoModel.id]);
  for (const extra of [{ videos: 0 }, { videos: 2 }, { images: 1 }, { audio: 1 }]) {
    assert.deepEqual(choices({ data, videos: 1, ...extra }), []);
  }
  for (const patch of [{ resolution: '1080p' }, { outscale: 2 }]) {
    assert.deepEqual(choices({ data: { ...data, ...patch }, videos: 1 }), []);
  }
});

async function switchingStore(t: TestContext, models: ModelDescriptor[], providers: ProviderConfig[]) {
  const { store } = await loadUi(t);
  store.setState({ activeProjectId: 'p', activeCanvasId: 'a', canvases: { 'p:a': canvasFixture() },
    models, providers, saveActiveCanvas: async () => {} });
  return store.getState();
}

test('accepting a Magnific alternative preserves the selected target resolution', async t => {
  const catalog = { models: [runwayVideoModel], providers: [runway], signedIn: false };
  const { addNode, updateNode, getActiveCanvas } = await switchingStore(t, catalog.models, catalog.providers);
  for (const resolution of ['4k', '2k', '1k']) {
    const node = addNode('video', { data: { mode: 'upscale', model: 'other', providerId: 'other', resolution } });
    const [target] = findModelAlternatives({ modality: 'video', data: node.data, videos: 1 }, catalog);
    assert.equal(target.id, runwayVideoModel.id);
    updateNode(node.id, alternativeModelPatch(target, node.data));
    const data = getActiveCanvas().nodes.at(-1).data;
    assert.deepEqual([data.model, data.resolution, data.outscale], [runwayVideoModel.id, resolution, undefined]);
  }
});

test('plain model and mode switches to Magnific default to 720p', async t => {
  const models = [runwayVideoModel], providers = [runway];
  const { addNode, updateNode, getActiveCanvas } = await switchingStore(t, models, providers);
  for (const switchMode of [false, true]) {
    const node = addNode('video', { data: { mode: 'text-to-video', model: 'ordinary', resolution: '1080p' } });
    const patch = switchMode ? resolveNodeModeSwitchPatch({ nodeType: 'video', nodeData: node.data,
      modeId: 'upscale', models, providers, accountStatus: null }) : { model: runwayVideoModel.id, providerId: runway.id };
    updateNode(node.id, patch);
    const data = getActiveCanvas().nodes.at(-1).data;
    assert.deepEqual([data.mode, data.model, data.resolution], ['upscale', runwayVideoModel.id, '720p']);
  }
});

test('switching to FLUX uses the scale range of the selected channel even when model IDs match', async t => {
  const relay = { ...router, id: 'relay' };
  const restricted: ModelDescriptor = { ...flux, providerId: relay.id,
    compatible: { source: 'catalog', protocol, declared: { protocol, upscaleRange: [2.5, 3] } },
    capabilities: videoUpscaleCapabilities(fluxVideo, { protocol }, { upscaleRange: [2.5, 3] }) };
  const { addNode, updateNode, getActiveCanvas } = await switchingStore(t, [flux, restricted], [router, relay]);
  for (const model of ['ordinary', fluxVideo]) {
    const node = addNode('video', { data: { model, providerId: router.id } });
    updateNode(node.id, { model: fluxVideo, providerId: relay.id });
    const data = getActiveCanvas().nodes.at(-1).data;
    assert.deepEqual([data.providerId, data.outscale, data.resolution], [relay.id, 2.5, undefined]);
    assert.ok(validUpscaleSpec(restricted, data.resolution, data.outscale));
  }
});
