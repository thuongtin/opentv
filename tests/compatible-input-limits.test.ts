import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { checkCompatibleLimits } from '../server/providers/provider-support.ts';
import { compatibleCatalog } from '../shared/compatible-capabilities.ts';
import { ModelUnavailableError } from '../server/providers/store.ts';
import { createServer } from './fixtures/server.ts';
import { makeValidPng } from './fixtures/media.ts';

test('frame references count once and the declared boundary is inclusive', () => {
  const [model] = compatibleCatalog({ providerId: 'studio', baseUrl: 'https://studio.invalid/v1' },
    new Map([['clip', { modality: 'video', maxInputImages: 2 }]]));
  const frames = { image: 'start.png', lastImage: 'end.png' };
  checkCompatibleLimits(model, { ...frames, referenceImages: ['start.png', 'end.png'] });
  assert.throws(() => checkCompatibleLimits(model, { ...frames, referenceImages: ['extra.png'] }),
    { name: 'ModelUnavailableError', modelId: 'clip', message: /at most 2 input images/ });
});

async function setup(t: TestContext) {
  const root = await mkdtemp(join(tmpdir(), 'opentv-compatible-limit-'));
  const studio = await createServer({
    configPath: join(root, 'config.json'), projectsDir: join(root, 'projects'), templatesPath: join(root, 'templates.json'),
    enableWatcher: false, tracking: { spmA: null }, prismCatalog: { env: 'off' },
  });
  t.after(async () => {
    await studio.close();
    await rm(root, { recursive: true, force: true });
  });
  const providerId = 'studio';
  const model = 'gpt-image-2';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(String(url));
    if (!String(url).endsWith('/models')) throw new Error('Unexpected media submission');
    return Response.json({ data: [
      { id: model },
      { id: 'clip', type: 'video', capabilities: { max_reference_images: 1 } },
    ] });
  });
  await studio.providers.upsertProvider({ id: 'opendesign-account', enabled: false });
  await studio.providers.upsertProvider({ id: providerId, baseUrl: 'https://studio.invalid/v1', apiKey: 'fixture',
    customModels: [{
      id: model, name: model, displayName: model, modality: 'image', providerId, providerKind: 'openai-compatible',
      costTier: 'standard', categories: [], compatible: { source: 'manual', protocol: 'openai-images-edit',
        declared: { protocol: 'openai-images-edit', maxInputImages: 1 } },
    }, {
      id: 'clip', name: 'clip', displayName: 'clip', modality: 'video', providerId, providerKind: 'openai-compatible',
      costTier: 'standard', categories: [], compatible: { source: 'manual', protocol: 'openai-videos',
        declared: { protocol: 'openai-videos', maxInputImages: 4 } },
    }],
  });
  const { project, canvas } = await studio.store.createProject({ name: 'Reference limits' });
  const inputAssets = await Promise.all([1, 2].map(i => studio.store.saveAssetBuffer(project.id, {
    buffer: makeValidPng(i), filename: i + '.png', kind: 'image', role: 'reference',
  })));
  return { studio, providerId, model, calls, project, canvas, inputAssets };
}

test('gateway and manual limits use the tightest declaration without inventing defaults', () => {
  const [model, plain] = compatibleCatalog({
    providerId: 'studio', baseUrl: 'https://studio.invalid/v1', customModels: [{
      id: 'clip', name: 'clip', displayName: 'clip', providerId: 'studio', providerKind: 'openai-compatible',
      categories: [], modality: 'video', costTier: 'standard', compatible: {
        source: 'manual', protocol: 'openai-videos', declared: { maxInputImages: 4, maxInputVideos: 5 },
      },
    }],
  }, new Map([['clip', { modality: 'video', maxInputImages: 1, maxInputVideos: 2 }], ['plain', { modality: 'video' }]]));
  assert.equal(model.compatible?.declared.maxInputImages, 1);
  assert.equal(model.compatible?.declared.maxInputVideos, 2);
  assert.equal(plain.compatible?.declared.maxInputImages, undefined);
  assert.equal(plain.compatible?.declared.maxInputVideos, undefined);
});

for (const type of ['image', 'video'] as const) {
  test(`${type} reference limits return HTTP 400 model_unavailable before submission`, async t => {
    const { studio, providerId, model: image, calls, project, canvas, inputAssets } = await setup(t);
    const model = type === 'image' ? image : 'clip';
    const mode = type === 'image' ? 'image-to-image' : 'reference-to-video';
    const { node } = await studio.store.addNode(project.id, canvas.id, {
      type, data: { providerId, model, prompt: 'Rain', mode, inputAssets },
    });
    const response = await studio.app.request(`/api/projects/${project.id}/canvases/${canvas.id}/nodes/${node.id}/run?wait=1`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const body = await response.json() as { code: string; modelId: string; error: string };
    assert.equal(response.status, 400);
    assert.equal(body.code, 'model_unavailable');
    assert.equal(body.modelId, model);
    assert.match(body.error, /at most 1 input images/);
    await assert.rejects(studio.executor.runWorkflow(project.id, canvas.id, { all: true }), ModelUnavailableError);
    assert.ok(calls.every(url => url.endsWith('/models')));
  });
}

test('video preflight counts planned references before upstream image submission', async t => {
  const { studio, providerId, model, calls, project, canvas, inputAssets } = await setup(t);
  const ids = [project.id, canvas.id] as const;
  const { node: source } = await studio.store.addNode(...ids, { type: 'image', data: { providerId, model, prompt: 'Still' } });
  const { node } = await studio.store.addNode(...ids, { type: 'video', data: {
    providerId, model: 'clip', prompt: 'Rain', mode: 'reference-to-video', inputAssets: inputAssets.slice(0, 1),
  } });
  await studio.store.connectNodes(...ids, { source: source.id, target: node.id, targetHandle: 'ref_image' });
  await assert.rejects(studio.executor.runWorkflow(...ids, { all: true, concurrency: 1 }),
    { name: 'ModelUnavailableError', modelId: 'clip', message: /at most 1 input images/ });
  assert.ok(calls.every(url => url.endsWith('/models')));
});
