import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';
import type { CanvasNode } from '../shared/types.ts';
import { eventBus } from '../server/events.ts';
import { createDefaultMcpDeps, importProjectAssetAndAttach } from '../server/mcp/tools.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';

test('video attachment cannot replay an old node after edits saved during cover generation', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cover-order-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const { projectStore } = createDefaultMcpDeps({ projectsRoot: dir, configPath: path.join(dir, 'config.json'), transport: 'stdio' });
  const { project } = await projectStore.createProject({ name: 'Fixture', kind: 'short-drama', aspectRatio: '9:16' });
  const projectId = project.id;
  const canvasId = project.canvases[0]!.id;
  const sourcePath = path.join(dir, 'clip.mp4');
  await writeFile(sourcePath, VALID_MP4_BUFFER);
  const node: CanvasNode = {
    id: 'video', type: 'video', position: { x: 0, y: 0 },
    data: { label: 'original', nodeType: 'video', status: 'idle' },
  };
  let client = await projectStore.updateCanvas(projectId, canvasId, { nodes: [node] });
  // Mirror the clean editor: node events replace the node without advancing the canvas revision.
  t.after(eventBus.subscribe(event => {
    if (event.projectId !== projectId || event.canvasId !== canvasId) return;
    if (event.type === 'node:updated' && event.nodeId === node.id) {
      client = { ...client, nodes: [event.payload?.node as CanvasNode] };
    }
    if (event.type === 'canvas:updated') {
      const canvas = event.payload?.canvas as typeof client;
      if (canvas.updatedAt >= client.updatedAt) client = canvas;
    }
  }));
  const cover = t.mock.method(projectStore as unknown as { ensureProjectCover(): Promise<void> }, 'ensureProjectCover', async () => {
    const current = await projectStore.getCanvas(projectId, canvasId);
    const nodes = current.nodes.map(n => ({ ...n, data: { ...n.data, label: 'edited' } }));
    client = await projectStore.updateCanvas(projectId, canvasId, { nodes }, { expectedRevision: current.revision });
  });
  await importProjectAssetAndAttach({ projectStore, projectId, canvasId, sourcePath, attachToNodeId: node.id });
  assert.equal(cover.mock.callCount(), 1);
  const moved = client.nodes.map(n => ({ ...n, position: { x: 20, y: 30 } }));
  await projectStore.updateCanvas(projectId, canvasId, { nodes: moved }, { expectedRevision: client.revision });
  const saved = await projectStore.getCanvas(projectId, canvasId);
  assert.equal(saved.nodes[0]?.data.label, 'edited');
  assert.equal(saved.nodes[0]?.data.inputAssets?.length, 1);
});
