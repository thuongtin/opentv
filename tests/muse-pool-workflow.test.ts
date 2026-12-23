import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { ProjectStore } from '../server/projects/store.ts';
import { createWorkflowProviderAdapter, ProviderService } from '../server/providers/store.ts';
import { WorkflowExecutor } from '../server/workflows/executor.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';

// The canvas run path (order journaling and node reservations) on top of a fake
// Muse Accounts gateway that is closed when the run starts. No real quota is involved.

async function setup(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-muse-workflow-'));
  const posts: string[] = [];
  const server = http.createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      if (req.method === 'POST' && req.url === '/v1/videos') {
        posts.push(req.url);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'job_1', status: 'completed' }));
      } else if (req.url === '/v1/videos/job_1/content') {
        res.writeHead(200, { 'Content-Type': 'video/mp4' });
        res.end(VALID_MP4_BUFFER);
      } else {
        res.writeHead(404);
        res.end();
      }
    });
  });
  const listen = (port: number) => new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve));
  await listen(0);
  const { port } = server.address() as AddressInfo;
  await new Promise(resolve => server.close(resolve));
  t.after(async () => {
    server.closeAllConnections();
    if (server.listening) await new Promise(resolve => server.close(resolve));
    await rm(root, { recursive: true, force: true });
  });

  const providers = new ProviderService(path.join(root, 'config.json'));
  await providers.upsertProvider({ id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true,
    baseUrl: `http://127.0.0.1:${port}/v1`, apiKey: 'synthetic-token', notes: 'engine=muse-pool' });
  const store = new ProjectStore(path.join(root, 'projects'), {}, { OPENTV_MEDIA_BATCHES: '1' });
  const { project, canvas } = await store.createProject({ name: 'Muse' });
  await store.addNode(project.id, canvas.id, { id: 'v1', type: 'video', data: {
    prompt: 'synthetic', mode: 'text-to-video', model: 'muse-pool/muse-video-2.0', providerId: 'muse-pool' } });
  const node = async () => (await store.getCanvas(project.id, canvas.id)).nodes.find(n => n.id === 'v1')!;
  const waiting = async () => {
    const deadline = Date.now() + 10_000;
    while ((await node()).data.status !== 'running') {
      assert.ok(Date.now() < deadline, 'node never started');
      await sleep(10);
    }
    await sleep(200);
  };
  return { executor: new WorkflowExecutor(store, createWorkflowProviderAdapter(providers)), ids: [project.id, canvas.id, 'v1'] as const,
    posts, node, waiting, open: () => listen(port) };
}

test('a run started while Muse Accounts is closed sends one job after it opens, even if run again', async t => {
  const { executor, ids, posts, node, waiting, open } = await setup(t);
  const first = executor.runNode(...ids);
  await waiting();
  await assert.rejects(executor.runNode(...ids));
  assert.equal(posts.length, 0);
  await open();
  await first;
  assert.equal(posts.length, 1);
  assert.equal((await node()).data.status, 'completed');
});

test('cancelling while Muse Accounts is closed sends nothing', async t => {
  const { executor, ids, posts, node, waiting, open } = await setup(t);
  const run = assert.rejects(executor.runNode(...ids));
  await waiting();
  const jobId = (await node()).data.lastJobId!;
  assert.equal(executor.cancelJob(jobId), true);
  await run;
  await open();
  await sleep(1_500);
  assert.equal(posts.length, 0);
  assert.notEqual((await node()).data.status, 'running');
});
