import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chargeDetail, chargeSnapshot } from '../server/agents/charge.ts';
import { callOpenTvMcpTool, createDefaultMcpDeps } from '../server/mcp/tools.ts';
import { resolveMediaBinaries } from '../server/media/ffmpeg.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';
import { estimateModelGenerationCostUsd, quoteModelGenerationCostUsd } from '../shared/model-presets.ts';
import { normalizeOpenDesignRow } from '../server/providers/opendesign.ts';
import { createTv104Fixture, PLUS_MEDIA_MODELS } from './helpers/opendesign-workspace-fixture.ts';

const model = 'doubao-seedance-2-6-261215';
const pricing = {
  unit: '1m_tokens', display: '$3.2–$12.8 / 1M tokens',
  tiers: [
    { label: '1080p / false', rate_usd: 12.8 }, { label: '1080p / true', rate_usd: 7.7 },
    { label: '4k / false', rate_usd: 5.2 }, { label: '4k / true', rate_usd: 3.2 },
    { label: '720p / false', rate_usd: 11.7 }, { label: '720p / true', rate_usd: 7 },
  ],
};
const row = { model, kind: 'video', pricing };
const video = normalizeOpenDesignRow(row)!;
const spec = { durationSec: 10, resolution: '1080p', aspectRatio: '16:9' };

test('video token rates are catalog metadata, not a per-second or per-clip quote', () => {
  assert.equal(video.priceUnit, '1m-tokens');
  assert.equal(video.priceUsd, undefined);
  assert.deepEqual(video.videoTokenRatesUsd, {
    '1080p': { false: 12.8, true: 7.7 }, '4k': { false: 5.2, true: 3.2 }, '720p': { false: 11.7, true: 7 },
  });
  const other = normalizeOpenDesignRow({ ...row, model: 'magi-2' })!;
  assert.equal(estimateModelGenerationCostUsd(other, spec), 0);
  assert.equal(video.priceLabel, 'TBD');
  assert.equal(quoteModelGenerationCostUsd(video, spec), undefined);
  for (const actualCostUsd of [0, 0.12345]) {
    assert.equal(estimateModelGenerationCostUsd(video, { ...spec, actualCostUsd }), actualCostUsd);
  }
});

test('auto and adaptive both require an upstream estimate', () => {
  const quotes = ['auto', 'adaptive', '16:9'].map(aspectRatio => {
    const settings = { ...spec, aspectRatio };
    return quoteModelGenerationCostUsd(video, settings);
  });
  assert.deepEqual(quotes, [undefined, undefined, undefined]);
});

test('a stale duration outside the catalog cannot produce a local token quote', () => {
  const limited = { ...video, capabilities: { ...video.capabilities, durations: [5, 10] } };
  assert.equal(quoteModelGenerationCostUsd(limited, { ...spec, durationSec: 15 }), undefined);
});

test('token metadata preserves existing curated receipt estimates without creating a workspace quote', () => {
  for (const [id, cost] of [['doubao-seedance-2-5-260628', 0.625], ['doubao-seedance-2-5-flash-261115', 0.585]] as const) {
    const descriptor = normalizeOpenDesignRow({ ...row, model: id })!;
    assert.equal(estimateModelGenerationCostUsd(descriptor, { durationSec: 5 }), cost);
    assert.equal(quoteModelGenerationCostUsd(descriptor, spec), undefined);
    assert.equal(descriptor.priceLabel, 'TBD');
  }
});

test('unpriced account videos and unsupported specs stay unknown, including malformed or incomplete tiers', () => {
  for (const tiers of [[], [pricing.tiers[1]], [pricing.tiers[0], pricing.tiers[0]],
    [{ label: '1080p / no', rate_usd: 1 }], [{ label: '1080p / false', rate_usd: -1 }]]) {
    const invalid = normalizeOpenDesignRow({ ...row, description: '$1/s', pricing: { ...pricing, tiers } })!;
    assert.equal(quoteModelGenerationCostUsd(invalid, spec), undefined);
    assert.equal(estimateModelGenerationCostUsd(invalid, spec), 0);
  }
  for (const override of [{ resolution: '480p' }, { durationSec: -1 }]) {
    assert.equal(quoteModelGenerationCostUsd(video, { ...spec, ...override }), undefined);
  }
  const unknown = normalizeOpenDesignRow({ model: 'unlisted-video', kind: 'video' })!;
  assert.equal(estimateModelGenerationCostUsd(unknown, spec), 0);
});

test('account video orders keep unknown estimates separate from settled zero and priced takes', async t => {
  const { studio, url, state } = await createTv104Fixture(t);
  const rows = [
    { ...PLUS_MEDIA_MODELS[0], ...row, description: '' },
    { ...PLUS_MEDIA_MODELS[0], model: 'unlisted-video', description: '' },
  ];
  state.plusModels = [...PLUS_MEDIA_MODELS, ...rows];
  await studio.providers.setActiveOpenDesignWorkspace('ws_plus');
  const { project, canvas } = await studio.store.createProject({ name: 'Video pricing' });
  const runs = [model, 'unlisted-video', model];
  for (const [index, id] of runs.entries()) {
    state.videoCost = index === 2 ? 0 : null;
    const nodeId = 'video-' + index;
    await studio.store.addNode(project.id, canvas.id, {
      id: nodeId, type: 'video', data: { ...spec, aspectRatio: '16:9', nodeType: 'video', label: 'Video', status: 'idle',
        model: 'opendesign:' + id, providerId: 'opendesign-account', prompt: 'waves', mode: 'text-to-video' },
    });
    const response = await fetch(url + '/api/projects/' + project.id + '/canvases/' + canvas.id + '/nodes/' + nodeId + '/run?wait=1',
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(response.status, 200);
  }
  const { summary } = await (await fetch(url + '/api/analytics/usage')).json();
  assert.equal(summary.totalCostUsd, 0);
  assert.equal(summary.unknownCostCount, 2);
  assert.equal(summary.settledCostUsd, 0);
  assert.equal(summary.totalGenerations, 3);
  const saved = await studio.store.getCanvas(project.id, canvas.id);
  assert.deepEqual(saved.nodes.map(node => node.data.takeHistory?.[0]?.costUsd), [undefined, undefined, 0]);
});

test('video-to-video receipts and results never infer a cost from probed input duration', async t => {
  const binaries = await resolveMediaBinaries();
  assert.ok(binaries.ffprobe);
  const { studio, state } = await createTv104Fixture(t, binaries);
  state.plusModels = [
    { ...row, capabilities: { max_input_videos: 1, resolutions: ['720p'], aspect_ratios: ['4:3'] } },
    { model: 'unlisted-video', kind: 'video' },
  ];
  state.videoCost = null;
  await studio.providers.setActiveOpenDesignWorkspace('ws_plus');
  const estimates: Array<number | undefined> = [];
  const result = await studio.providers.generateVideo({
    model: 'opendesign:' + model, prompt: 'waves', mode: 'video-to-video', resolution: '720p',
    duration: 5, aspectRatio: '4:3', video: VALID_MP4_BUFFER,
    onReceipt: async event => { estimates.push(event.estimatedCostUsd); },
  });
  assert.deepEqual(estimates, [undefined, undefined]);
  assert.equal(result.estimatedCostUsd, undefined);
  const unknown = await studio.providers.generateVideo({
    model: 'opendesign:unlisted-video', prompt: 'waves', mode: 'text-to-video', duration: 5,
  });
  assert.equal(unknown.estimatedCostUsd, undefined);
});

test('a mixed batch keeps the settled subtotal separate from the last unknown video take', async t => {
  const { studio, url, state } = await createTv104Fixture(t);
  state.plusModels = [{ ...PLUS_MEDIA_MODELS[0], model: 'other-token-video', description: '', pricing }];
  state.onVideoPoll = () => {
    state.videoCost = state.videoSubmissions.length === 1 ? 0.32 : null;
    return undefined;
  };
  await studio.providers.setActiveOpenDesignWorkspace('ws_plus');
  const { project, canvas } = await studio.store.createProject({ name: 'Mixed batch' });
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', data: { ...spec, aspectRatio: '16:9', label: 'Clip', batchCount: 2, prompt: 'waves',
      model: 'opendesign:other-token-video', providerId: 'opendesign-account', mode: 'text-to-video' },
  });
  const response = await fetch(url + '/api/projects/' + project.id + '/canvases/' + canvas.id + '/nodes/clip/run?wait=1',
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.equal(response.status, 200);
  const saved = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0].data;
  assert.deepEqual(saved.takeHistory?.map(take => take.costUsd), [0.32, undefined]);
  const { summary } = await (await fetch(url + '/api/analytics/usage')).json();
  assert.equal(summary.settledCostUsd, 0.32);
  assert.equal(summary.unknownCostCount, 1);
  assert.equal(saved.lastCostUsd, undefined);
});

test('MCP selecting an unknown account take clears the previously selected cost', async t => {
  const { studio } = await createTv104Fixture(t);
  const { project, canvas } = await studio.store.createProject({ name: 'Switch cost' });
  const take = { createdAt: new Date().toISOString(), prompt: 'waves', providerId: 'opendesign-account' };
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', data: { label: 'Clip', lastCostUsd: 0.32, activeTakeIndex: 0,
      takeHistory: [{ ...take, id: 'first', costUsd: 0.32 }, { ...take, id: 'last' }] },
  });
  const deps = createDefaultMcpDeps({ projectsRoot: studio.store.projectsRoot, configPath: studio.providers.configPath });
  const switched = await callOpenTvMcpTool('opentv_update_node', {
    projectId: project.id, canvasId: canvas.id, nodeId: 'clip', activeTakeIndex: 1,
  }, deps);
  assert.notEqual(switched.isError, true);
  const saved = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0].data;
  assert.equal(saved.activeTakeIndex, 1);
  assert.equal(saved.lastCostUsd, undefined);
});

test('agent approval marks automatic aspect token video as unknown without inventing a price', async t => {
  const { studio } = await createTv104Fixture(t);
  const { project, canvas } = await studio.store.createProject({ name: 'Approval' });
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', data: { ...spec, aspectRatio: 'auto', model: video.id, providerId: video.providerId },
  });
  const snapshot = chargeSnapshot(await studio.providers.getAccountStatus(), await studio.store.getCanvas(project.id, canvas.id),
    'opentv_run_node', { nodeId: 'clip' }, {});
  const detail = chargeDetail(snapshot, [video]);
  assert.deepEqual(detail.videoAudio, [{ id: 'clip', enabled: false, unknownCost: true }]);
  assert.doesNotMatch(detail.description, /\$/);
});

for (const path of ['executor', 'MCP']) {
  test(path + ' recognizes legacy OpenDesign video takes only when the provider is missing', async t => {
    const { studio } = await createTv104Fixture(t);
    const { project, canvas } = await studio.store.createProject({ name: 'Legacy video' });
    const take = { createdAt: new Date().toISOString(), prompt: 'waves', modelId: 'opendesign:' + model };
    await studio.store.addNode(project.id, canvas.id, {
      id: 'clip', type: 'video', data: { label: 'Clip', lastCostUsd: 0.32, activeTakeIndex: 0,
        takeHistory: [{ ...take, id: 'paid', costUsd: 0.32 }, { ...take, id: 'other', providerId: 'custom' },
          { ...take, id: 'retake' }] },
    });
    const deps = createDefaultMcpDeps({ projectsRoot: studio.store.projectsRoot, configPath: studio.providers.configPath });
    const select = async (activeTakeIndex: number) => {
      if (path === 'executor') {
        await studio.executor.selectNodeTake(project.id, canvas.id, 'clip', activeTakeIndex);
      } else {
        const result = await callOpenTvMcpTool('opentv_update_node', {
          projectId: project.id, canvasId: canvas.id, nodeId: 'clip', activeTakeIndex,
        }, deps);
        assert.notEqual(result.isError, true);
      }
      const saved = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0].data;
      assert.equal(saved.activeTakeIndex, activeTakeIndex);
      return saved.lastCostUsd;
    };
    assert.equal(await select(1), 0.32);
    assert.equal(await select(2), undefined);
  });
}
