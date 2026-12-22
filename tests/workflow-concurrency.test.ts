import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { NATIVE_AGENT_TOOLS } from '../server/agents/runtime.ts';
import { OPENTV_MCP_TOOL_MAP } from '../server/mcp/tools.ts';
import { ProjectStore } from '../server/projects/store.ts';
import { createSlots } from '../server/providers/local-engine-slots.ts';
import { WorkflowExecutor, type ProviderGatewayLike } from '../server/workflows/executor.ts';
import { runNodePool } from '../server/workflows/node-pool.ts';
import { resolveWorkflowConcurrency } from '../shared/workflow-concurrency.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';

/** Independent video nodes and a fake provider that holds each job until released. */
async function setup(t: TestContext, count: number) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-concurrency-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const store = new ProjectStore(root);
  const { project, canvas } = await store.createProject({ name: 'Concurrency' });
  const ids = [project.id, canvas.id] as const;
  const names = Array.from({ length: count }, (_, i) => `v${i}`);
  for (const id of names) await store.addNode(...ids, { id, type: 'video', data: { prompt: id, mode: 'text-to-video' } });

  const state = { active: 0, peak: 0, started: [] as string[], fail: new Set<string>() };
  const gate = Promise.withResolvers<void>();
  const unexpected = async () => { throw new Error('unexpected call'); };
  const providers: ProviderGatewayLike = {
    generateText: unexpected,
    generateImage: unexpected,
    generateAudio: unexpected,
    async generateVideo({ prompt, signal }) {
      state.started.push(prompt);
      state.active += 1;
      state.peak = Math.max(state.peak, state.active);
      try {
        const aborted = Promise.withResolvers<never>();
        const onAbort = () => aborted.reject(signal?.reason);
        signal?.addEventListener('abort', onAbort, { once: true });
        await Promise.race([gate.promise, aborted.promise]);
        signal?.removeEventListener('abort', onAbort);
        if (state.fail.has(prompt)) throw new Error(`synthetic failure ${prompt}`);
        return { outputs: [{ buffer: VALID_MP4_BUFFER, mimeType: 'video/mp4' }], model: 'fake' };
      } finally {
        state.active -= 1;
      }
    },
  };
  return { ids, store, state, gate, executor: new WorkflowExecutor(store, providers) };
}

async function until(check: () => boolean) {
  const deadline = Date.now() + 10_000;
  while (!check()) {
    assert.ok(Date.now() < deadline, 'condition not reached in time');
    await sleep(5);
  }
}

test('the level resolves to 1-100 and keeps the default of 3', () => {
  for (const [input, expected] of [
    [undefined, 3], [2.5, 3], [Number.NaN, 3], [0, 1], [-1, 1], [1, 1], [6, 6], [100, 100], [101, 100],
  ] as const) assert.equal(resolveWorkflowConcurrency(input), expected, String(input));
});

test('MCP and the built-in agent accept 1-100', () => {
  const schema = OPENTV_MCP_TOOL_MAP.get('opentv_run_workflow')!.inputShape.concurrency;
  for (const value of [undefined, 1, 6, 100]) assert.equal(schema.safeParse(value).success, true, String(value));
  for (const value of [0, 1.5, 101]) assert.equal(schema.safeParse(value).success, false, String(value));
  const native = NATIVE_AGENT_TOOLS.find(tool => tool.function.name === 'run_workflow')!;
  const { concurrency } = native.function.parameters.properties as Record<string, { maximum?: number }>;
  assert.equal(concurrency.maximum, 100);
});

for (const [concurrency, count, peak] of [[undefined, 8, 3], [6, 9, 6], [20, 24, 20]] as const) {
  test(`concurrency ${concurrency ?? 'default'} runs exactly ${peak} jobs at once`, async t => {
    const { ids, state, gate, executor } = await setup(t, count);
    const run = executor.runWorkflow(...ids, { all: true, concurrency });
    await until(() => state.active === peak);
    await sleep(50);
    assert.equal(state.started.length, peak, 'no extra job starts while the level is full');
    gate.resolve();
    const { job, canvas } = await run;
    assert.equal(job.status, 'completed');
    assert.equal(state.peak, peak);
    assert.equal(state.started.length, count);
    assert.ok(canvas.nodes.every(node => node.data.status === 'completed'));
  });
}

test('cancelling stops the running jobs and never starts the waiting ones', async t => {
  const { ids, store, state, executor } = await setup(t, 9);
  const run = executor.runWorkflow(...ids, { all: true, concurrency: 6 });
  const settled = run.then(() => 'resolved', () => 'rejected');
  await until(() => state.active === 6);
  const workflow = executor.listJobs().find(job => !job.nodeId)!;
  assert.equal(executor.cancelJob(workflow.id), true);
  await settled;
  assert.equal(state.active, 0);
  assert.equal(state.started.length, 6);
  assert.equal(executor.getJob(workflow.id)?.status, 'cancelled');
  assert.ok((await store.getCanvas(...ids)).nodes.every(node => !['running', 'queued'].includes(node.data.status ?? '')));
});

test('one failed job leaves the others intact', async t => {
  const { ids, store, state, gate, executor } = await setup(t, 9);
  state.fail.add('v1');
  gate.resolve();
  const { job } = await executor.runWorkflow(...ids, { all: true, concurrency: 6, stopOnError: false });
  assert.equal(job.status, 'error');
  assert.equal(state.started.length, 9);
  const nodes = (await store.getCanvas(...ids)).nodes;
  for (const node of nodes) assert.equal(node.data.status, node.id === 'v1' ? 'error' : 'completed', node.id);
});

test('with stopOnError, jobs already running still finish and save', async t => {
  const { ids, store, state, gate, executor } = await setup(t, 6);
  state.fail.add('v0');
  const run = assert.rejects(executor.runWorkflow(...ids, { all: true, concurrency: 6, stopOnError: true }), /synthetic failure v0/);
  await until(() => state.active === 6);
  gate.resolve();
  await run;
  const nodes = (await store.getCanvas(...ids)).nodes;
  assert.deepEqual(nodes.filter(node => node.data.status === 'completed').map(node => node.id), ['v1', 'v2', 'v3', 'v4', 'v5']);
});

test('local editor renders stay at 4 without holding back other nodes', async () => {
  const nodes = [
    ...Array.from({ length: 7 }, () => ({ type: 'editor' })),
    ...Array.from({ length: 10 }, () => ({ type: 'video' })),
  ];
  const active = { editor: 0, video: 0 };
  const peak = { editor: 0, video: 0, total: 0 };
  let done = 0;
  await runNodePool(nodes, 12, () => false, async ({ type }) => {
    const kind = type as 'editor' | 'video';
    active[kind] += 1;
    peak[kind] = Math.max(peak[kind], active[kind]);
    peak.total = Math.max(peak.total, active.editor + active.video);
    await sleep(5);
    active[kind] -= 1;
    done += 1;
  });
  assert.equal(done, nodes.length);
  assert.equal(peak.editor, 4);
  assert.equal(peak.total, 12);
});

test('local engine slots are first come, first served and drop cancelled waiters', async () => {
  const slots = createSlots(1);
  const release = await slots.acquire();
  const controller = new AbortController();
  const cancelled = assert.rejects(slots.acquire(controller.signal), /stop/);
  const next = slots.acquire();
  controller.abort(new Error('stop'));
  await cancelled;
  release();
  release();
  const releaseNext = await next;
  const last = slots.acquire();
  assert.equal(await Promise.race([last.then(() => 'free'), sleep(20, 'waiting')]), 'waiting');
  releaseNext();
  (await last)();
});
