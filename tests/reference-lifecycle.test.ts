import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { ProjectStore } from '../server/projects/store.ts';
import { TemplateStore } from '../server/projects/templates.ts';
import { ProviderService } from '../server/providers/store.ts';
import { captureRunInputs, fingerprint, reviewRun, takeFingerprints } from '../server/workflows/run-review.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import type { CanvasNode } from '../shared/types.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';

const links = [{ kind: 'video' as const, url: 'https://cdn.example/private-video' },
  { kind: 'audio' as const, url: 'https://cdn.example/private-audio' }];
const providerId = 'studio';
const baseUrl = 'https://api.dev.runwayml.com/v1';
const model = 'seedance2';
const data = { mode: 'reference-to-video', model, providerId, prompt: 'Ocean' };
const node: CanvasNode = { type: 'video', id: 'v', position: { x: 0, y: 0 },
  data: { ...data, label: 'Ocean', nodeType: 'video', status: 'idle', referenceLinks: links } };

async function fixture(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'otv-reference-state-'));
  t.after(() => rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const templates = new TemplateStore(join(dir, 'templates.json'));
  return { templates, store: new ProjectStore(dir), service: new ProviderService(join(dir, 'config.json')) };
}

test('saving a workflow template removes reference links without altering the source', async t => {
  const { templates } = await fixture(t);
  const template = await templates.saveTemplate({ name: 'Reference', nodes: [node], edges: [] });
  assert.equal(template.nodes[0].data.referenceLinks, undefined);
  assert.doesNotMatch(await readFile(templates.templatesPath, 'utf8'), /private-video|private-audio/);
  assert.deepEqual(node.data.referenceLinks, links);
});

test('instantiating an older template drops embedded reference links', async t => {
  const { store, templates } = await fixture(t);
  const saved = await templates.saveTemplate({ name: 'Reference', nodes: [node], edges: [] });
  t.mock.method(templates, 'getTemplate', async () => ({ ...saved, nodes: [node] }));
  const { canvas } = await templates.instantiateProject(store, saved.id);
  assert.equal(canvas.nodes[0].data.referenceLinks, undefined);
  assert.deepEqual(node.data.referenceLinks, links);
});

for (const remote of [false, true]) {
  test('whole workflow reuses only unchanged local references, links=' + remote, async t => {
    const { store, service } = await fixture(t);
    await service.upsertProvider({ id: providerId, baseUrl, apiKey: 'offline', name: 'Studio',
      kind: 'openai-compatible', enabled: true });
    const { project, canvas } = await store.createProject({ name: 'Reuse' });
    const ids = [project.id, canvas.id] as const;
    const file = await store.saveAssetBuffer(project.id, { filename: 'clip.mp4', kind: 'video',
      buffer: VALID_MP4_BUFFER, role: 'ref_video' });
    const output = await store.saveAssetBuffer(project.id, { filename: 'result.mp4', kind: 'video',
      buffer: VALID_MP4_BUFFER, role: 'output' });
    await store.addNode(...ids, { type: 'video', data: { ...data, inputAssets: [file], referenceLinks: remote ? links : [] } });
    const current = await store.getCanvas(...ids);
    const shot = current.nodes[0];
    const models = compatibleCatalog({ baseUrl, providerId }, readCompatibleCatalog([{ id: model }]));
    const inputs = fingerprint(await captureRunInputs(store, project, current, shot, () => true, undefined, models[0]));
    const hashes = await takeFingerprints(store, project.id, inputs, [output], () => true);
    shot.data = { ...shot.data, status: 'completed', outputAssets: [output], takeHistory: [
      { ...hashes, id: 'take', modelId: model, providerId, createdAt: '', prompt: data.prompt, outputAssets: [output] },
    ] };
    const saved = await store.updateCanvas(...ids, { nodes: current.nodes });
    const read = t.mock.method(service, 'getAgentProviderApiKey');
    const { rows } = await reviewRun(store, ...ids, { all: true }, saved.revision!, models, () => true, service);
    assert.equal(rows[0].state, remote ? 'confirm' : 'reuse');
    assert.equal(Boolean(rows[0].references), remote);
    assert.equal(read.mock.callCount(), remote ? 1 : 0);
  });
}
