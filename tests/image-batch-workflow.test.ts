import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test, type TestContext } from 'node:test';
import { ProjectStore } from '../server/projects/store.ts';
import { WorkflowExecutor } from '../server/workflows/executor.ts';
import { imageLedger, readImageBatches, reserveImage } from '../server/workflows/image-batches.ts';
import { makeValidPng } from './fixtures/media.ts';

async function interrupted(t: TestContext, reason: string, workflow: boolean, count = 4, operation?: string) {
  const dir = await mkdtemp(path.join(tmpdir(), 'image-batch-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new ProjectStore(dir, {}, { OPENTV_MEDIA_BATCHES: '1' });
  const { project, canvas } = await store.createProject({ name: 'partial' });
  const args = [project.id, canvas.id, 'shot'] as const;
  await store.addNode(project.id, canvas.id, { id: 'shot', type: 'image',
    data: { label: 'shot', prompt: 'original', model: 'fixture', providerId: 'opendesign-account', batchCount: count } });
  if (workflow) {
    await store.addNode(project.id, canvas.id, { id: 'next', type: 'image',
      data: { label: 'next', prompt: 'downstream', model: 'fixture', mode: 'image-to-image', providerId: 'custom' } });
    await store.updateCanvas(project.id, canvas.id, { edges: [{ id: 'link', source: 'shot', target: 'next' }] });
  }
  const file = imageLedger(project.rootDir, canvas.id, 'shot');
  const keys: string[] = [];
  const downstream: string[][] = [];
  const controller = new AbortController();
  const unexpected = async (): Promise<never> => { throw new Error('Unexpected provider'); };
  let interrupt = true;
  const executor = new WorkflowExecutor(store, {
    checksDispatch: true,
    generateText: unexpected, generateVideo: unexpected, generateAudio: unexpected,
    async generateImage({ batchItem, beforeDispatch, prompt, imagePaths, idempotencyKey }) {
      if (prompt === 'downstream') {
        assert.equal(batchItem, undefined);
        assert.ok(idempotencyKey?.endsWith(':next'));
        downstream.push(imagePaths!);
      } else {
        assert.ok(batchItem);
        if (reason === 'before prepare' && interrupt && keys.length === 1) {
          interrupt = false;
          throw new Error(reason);
        }
        const key = batchItem.prepare({ accountHash: 'member' }, 'fixture');
        if (interrupt && keys.length === 1) {
          interrupt = false;
          if (reason === 'cancel') controller.abort();
          else if (reason !== 'accepted') throw new Error(reason);
        }
        await beforeDispatch?.();
        if (!batchItem.taskId) {
          batchItem.dispatch('generate', JSON.stringify({ prompt }), []);
          keys.push(key);
          batchItem.accepted('task-' + keys.length);
          if (reason === 'accepted' && keys.length === 2) throw new Error(reason);
        }
      }
      return { model: 'fixture', costUsd: 0.25, outputs: [{ buffer: makeValidPng(keys.length), mimeType: 'image/png' }] };
    },
  });
  const key = operation ?? (reason === 'before prepare' ? 'operation' : undefined);
  const options = key ? { externalMcp: true, guarded: true, idempotencyKey: key } : {};
  await assert.rejects(executor.runNode(...args, { ...options, signal: controller.signal }));
  const [first] = readImageBatches(file);
  assert.equal(first.items[0].status, 'saved');
  assert.equal(first.items[1].status, reason === 'accepted' ? 'submitted' : 'unsubmitted');
  const read = async () => (await store.getCanvas(project.id, canvas.id)).nodes.find(n => n.id === 'shot')!.data;
  const runWorkflow = () => executor.runWorkflow(project.id, canvas.id, { all: true });
  return { keys, first, downstream, read, runWorkflow, store, args, executor, file, run: () => executor.runNode(...args, options),
    edit: () => store.updateNode(...args, { data: { prompt: 'changed' } }) };
}

for (const reason of ['cancel', 'upload failed', 'authentication failed']) {
  for (const edited of [false, true]) {
    test('before image two ' + reason + ' never consumes the next ' + (edited ? 'edited' : 'unchanged') + ' run', async t => {
      const { keys, first, read, run, edit } = await interrupted(t, reason, false);
      if (edited) await edit();
      await run();
      const data = await read();
      assert.equal(data.status, 'completed');
      assert.equal(data.outputAssets?.length, 4);
      assert.equal(data.batchWarning, undefined);
      assert.equal(keys.length, edited ? 5 : 4);
      assert.equal(new Set(keys).size, keys.length);
      if (edited) assert.ok(!keys[1].startsWith(first.id));
      else assert.deepEqual(keys, first.items.map(i => i.key));
      assert.equal(data.takeHistory?.[0].outputAssets?.[0].id, first.items[0].outputs?.[0].id);
    });
  }
}

for (const reason of ['upload failed', 'accepted']) {
  test('workflow after ' + reason + ' only passes a full current batch downstream', async t => {
    const { keys, downstream, read, runWorkflow } = await interrupted(t, reason, true);
    if (reason === 'accepted') {
      await assert.rejects(runWorkflow(), /restored/);
      assert.equal(downstream.length, 0);
      assert.equal(keys.length, 2);
    }
    await runWorkflow();
    assert.equal(keys.length, 4);
    assert.equal((await read()).outputAssets?.length, 4);
    assert.equal(downstream.length, 1);
    assert.equal(downstream[0].length, 4);
  });
}

test('external MCP retries the same batch after image two fails before prepare', async t => {
  const { run, keys, first } = await interrupted(t, 'before prepare', false);
  const result = await run();
  assert.deepEqual(keys, first.items.map(item => item.key));
  assert.equal(result.node.data.outputAssets?.length, 4);
  await assert.rejects(run(), /already/);
});

for (const edited of [true, false]) {
  test('adaptation all reruns a recovered ' + (edited ? 'edited' : 'partial') + ' batch before downstream', async t => {
    const { keys, downstream, read, runWorkflow, edit, store, args } = await interrupted(t, 'accepted', true);
    await store.updateProject(args[0], { tags: ['adaptation'] });
    if (edited) await edit();
    const restored = await runWorkflow();
    assert.equal(restored.job.status, 'error');
    assert.equal((await read()).stale, true);
    assert.equal(downstream.length, 0);
    assert.equal(keys.length, 2);
    const complete = await runWorkflow();
    assert.equal(complete.job.status, 'completed');
    assert.equal(keys.length, edited ? 6 : 4);
    assert.equal((await read()).stale, false);
    assert.deepEqual(downstream.map(paths => paths.length), [4]);
  });
}

for (const state of ['error', 'missing', 'idle', 'completed'] as const) {
  test('adaptation all after a saved image batch with current state ' + state, async t => {
    const { keys, run, runWorkflow, store, args, read } = await interrupted(t, 'upload failed', false, 2);
    await store.updateProject(args[0], { tags: ['adaptation'] });
    const { canvas } = await run();
    assert.equal(keys.length, 2);
    const data = canvas.nodes.find(n => n.id === args[2])!.data;
    assert.equal(data.status, 'completed');
    assert.equal(data.outputAssets?.length, 2);
    if (state === 'missing') data.outputAssets = [];
    else data.status = state;
    await store.updateCanvas(args[0], args[1], { nodes: canvas.nodes });
    assert.equal((await runWorkflow()).job.status, 'completed');
    assert.equal(keys.length, state === 'completed' ? 2 : 4);
    const result = await read();
    assert.equal(result.lastJobId === data.lastJobId, state === 'completed');
    assert.equal(result.outputAssets?.length, 2);
  });
}

test('recovering the last image with a missing earlier take never publishes a complete batch', async t => {
  const { keys, downstream, read, runWorkflow, store, args } = await interrupted(t, 'accepted', true, 2);
  const canvas = await store.getCanvas(args[0], args[1]);
  canvas.nodes.find(n => n.id === 'shot')!.data.takeHistory = [];
  await store.updateCanvas(args[0], args[1], { nodes: canvas.nodes });
  await assert.rejects(runWorkflow(), /restored/);
  const result = await read();
  assert.equal(result.stale, true);
  assert.equal(result.outputAssets?.length, 1);
  assert.equal(keys.length, 2);
  assert.equal(downstream.length, 0);
});

test('default-off adaptation all skips a completed stale image even after opt-in recovery', async t => {
  const { store, args, run, read } = await interrupted(t, 'accepted', true);
  await store.updateProject(args[0], { tags: ['adaptation'] });
  await run();
  assert.equal((await read()).stale, true);
  const project = await store.getProject(args[0]);
  const disabled = new ProjectStore(path.dirname(project.rootDir), {}, {});
  const calls: string[] = [];
  const unexpected = async (): Promise<never> => { throw new Error('Unexpected provider'); };
  const executor = new WorkflowExecutor(disabled, {
    generateText: unexpected, generateVideo: unexpected, generateAudio: unexpected,
    async generateImage({ prompt }) {
      calls.push(prompt);
      return { model: 'fixture', outputs: [{ buffer: makeValidPng(4), mimeType: 'image/png' }] };
    },
  });
  const result = await executor.runWorkflow(args[0], args[1], { all: true });
  assert.equal(result.job.status, 'completed');
  assert.deepEqual(calls, ['downstream']);
});


for (const reason of ['cancelled', 'skipped']) {
  test('a ' + reason + ' image releases its reservation while a sibling is still running', async t => {
    const root = await mkdtemp(path.join(tmpdir(), 'image-reservations-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const store = new ProjectStore(root, {}, { OPENTV_MEDIA_BATCHES: '1' });
    const { project, canvas } = await store.createProject({ name: 'locks' });
    const skipped = reason === 'skipped';
    for (const id of skipped ? ['source', 'broken', 'hold', 'target'] : ['hold', 'target']) {
      await store.addNode(project.id, canvas.id, { id, type: 'image', data: {
        prompt: id, model: 'fixture', providerId: id === 'target' ? 'opendesign-account' : 'custom',
      } });
    }
    if (skipped) await store.updateCanvas(project.id, canvas.id, { edges: [
      { id: 'ok', source: 'source', target: 'hold' }, { id: 'fail', source: 'broken', target: 'target' },
    ] });
    const entered = Promise.withResolvers<void>();
    const release = Promise.withResolvers<void>();
    const unexpected = async (): Promise<never> => { throw new Error('Unexpected provider'); };
    const executor = new WorkflowExecutor(store, {
      generateVideo: unexpected, generateText: unexpected, generateAudio: unexpected,
      async generateImage({ prompt }) {
        if (prompt === 'broken') throw new Error('unavailable');
        if (prompt === 'hold') {
          entered.resolve();
          await release.promise;
        }
        assert.notEqual(prompt, 'target');
        return { model: 'fixture', outputs: [{ buffer: makeValidPng(1), mimeType: 'image/png' }] };
      },
    });
    const running = executor.runWorkflow(project.id, canvas.id, { all: true, stopOnError: false, concurrency: 1 });
    try {
      await Promise.race([entered.promise, running.then(() => assert.fail('sibling never started'))]);
      const file = imageLedger(project.rootDir, canvas.id, 'target');
      if (!skipped) {
        assert.throws(() => reserveImage(file), /busy/);
        const queued = executor.listJobs(project.id).find(job => job.nodeId === 'target' && job.status === 'queued');
        assert.ok(queued && executor.cancelJob(queued.id));
      }
      reserveImage(file)();
    } finally {
      release.resolve();
      await running;
    }
  });
}

for (const mode of ['regular', 'adaptation', 'guarded']) {
  test('default-off all selection matches main after reconciliation in ' + mode, async t => {
    const root = await mkdtemp(path.join(tmpdir(), 'image-selection-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const store = new ProjectStore(root, {}, {});
    const { project, canvas } = await store.createProject({ name: 'selection', tags: mode === 'regular' ? [] : ['adaptation'] });
    const ids = ['done', 'stale', 'interrupted', 'missing', 'ready', 'error', 'idle'];
    for (const id of ids) {
      await store.addNode(project.id, canvas.id, { id, type: 'image', data: {
        prompt: id, model: 'fixture', providerId: 'opendesign-account',
      } });
    }
    const calls: string[] = [];
    const unexpected = async (): Promise<never> => { throw new Error('Unexpected provider'); };
    const executor = new WorkflowExecutor(store, {
      generateVideo: unexpected, generateText: unexpected, generateAudio: unexpected,
      async generateImage(input) {
        calls.push(input.prompt);
        return { model: 'fixture', outputs: [{ buffer: makeValidPng(1), mimeType: 'image/png' }] };
      },
    });
    const seed = await executor.runNode(project.id, canvas.id, 'done');
    const nodes = seed.canvas.nodes;
    for (const node of nodes) {
      if (node.id === 'ready') continue;
      node.data.status = node.id === 'interrupted' ? 'running' : 'completed';
      if (node.id === 'error' || node.id === 'idle') node.data.status = node.id;
      node.data.stale = node.id === 'stale';
      if (node.id !== 'missing') node.data.outputAssets = seed.node.data.outputAssets;
    }
    await store.updateCanvas(project.id, canvas.id, { nodes });
    await executor.reconcileCanvasExecutionState(await store.getCanvas(project.id, canvas.id));
    calls.length = 0;
    await executor.runWorkflow(project.id, canvas.id, { all: true, guarded: mode === 'guarded' });
    assert.deepEqual(calls.sort(), mode === 'adaptation' ? ['error', 'idle', 'missing', 'ready'] : ids.sort());
  });
}

for (const count of [4, 3]) {
  for (const manual of [false, true]) {
    test('replaying op-1 cannot reorder ' + count + ' images completed by ' + (manual ? 'Studio' : 'op-2'), async t => {
      const { executor, args, keys, first, run } = await interrupted(t, count === 3 ? 'accepted' : 'upload failed', false, count, 'op-1');
      const resume = () => executor.runNode(...args, manual ? {} : { externalMcp: true, guarded: true, idempotencyKey: 'op-2' });
      if (count === 3) {
        const recovered = await resume();
        assert.equal(recovered.node.data.stale, true);
        assert.equal(keys.length, 2);
      }
      assert.equal((await resume()).node.data.outputAssets?.length, count);
      const before = first.items.map(item => item.key);
      assert.deepEqual(keys, before);
      await assert.rejects(run(), /already/);
      if (!manual) await assert.rejects(resume(), /already/);
      assert.deepEqual(keys, before);
    });
  }
}

test('a legacy receipt and an intervening lookup both survive a manual continuation', async t => {
  const { executor, args, file, first, keys, run } = await interrupted(t, 'accepted', false, 3, 'op-1');
  const db = new DatabaseSync(file);
  try {
    db.exec("UPDATE batches SET data=json_remove(data, '$.operations')");
  } finally { db.close(); }
  const lookup = () => executor.runNode(...args, { guarded: true, idempotencyKey: 'op-2' });
  assert.equal((await lookup()).node.data.stale, true);
  assert.equal(keys.length, 2);
  await executor.runNode(...args);
  const [saved] = readImageBatches(file);
  assert.equal(saved.operations?.length, 2);
  assert.ok(saved.operations?.includes(first.operation!));
  assert.ok(saved.operations?.every(value => /^[0-9a-f]{64}$/.test(value)));
  await assert.rejects(run(), /already/);
  await assert.rejects(lookup(), /already/);
  assert.deepEqual(keys, first.items.map(item => item.key));
});

test('adaptation all refreshes an edited final recovery only once after a canvas commit interruption', async t => {
  const { args, store, edit, runWorkflow, keys, read, file } = await interrupted(t, 'accepted', false, 2);
  await store.updateProject(args[0], { tags: ['adaptation'] });
  await edit();
  const db = new DatabaseSync(file);
  try {
    db.exec("CREATE TRIGGER fail BEFORE UPDATE ON batches WHEN json_extract(NEW.data, '$.items[1].status')='saved' BEGIN SELECT RAISE(ABORT, 'disk full'); END");
    assert.equal((await runWorkflow()).job.status, 'error');
    assert.equal((await read()).stale, true);
    assert.equal(readImageBatches(file)[0].items[1].status, 'submitted');
    assert.equal(keys.length, 2);
    db.exec('DROP TRIGGER fail');
  } finally { db.close(); }
  assert.equal((await runWorkflow()).job.status, 'completed');
  assert.equal(keys.length, 4);
  assert.equal((await read()).stale, false);
  assert.equal((await runWorkflow()).job.status, 'completed');
  assert.equal(keys.length, 4);
});

for (const change of ['regeneration', 'take selection']) {
  test('adaptation all skips a completed image after upstream ' + change, async t => {
    const root = await mkdtemp(path.join(tmpdir(), 'image-stale-'));
    t.after(() => rm(root, { recursive: true, force: true }));
    const store = new ProjectStore(root, {}, { OPENTV_MEDIA_BATCHES: '1' });
    const { project, canvas } = await store.createProject({ name: 'stale', tags: ['adaptation'] });
    const ids = [project.id, canvas.id] as const;
    for (const id of ['source', 'shot']) {
      await store.addNode(...ids, { id, type: 'image', data: {
        prompt: id, model: 'fixture', providerId: id === 'shot' ? 'opendesign-account' : 'custom',
        mode: id === 'shot' ? 'image-to-image' : 'text-to-image',
      } });
    }
    await store.updateCanvas(...ids, { edges: [{ id: 'link', source: 'source', target: 'shot' }] });
    const calls: string[] = [];
    const unexpected = async (): Promise<never> => { throw new Error('Unexpected provider'); };
    const executor = new WorkflowExecutor(store, {
      generateText: unexpected, generateAudio: unexpected, generateVideo: unexpected,
      async generateImage({ prompt, batchItem, beforeDispatch }) {
        if (prompt === 'shot') {
          assert.ok(batchItem);
          batchItem.prepare({ accountHash: 'member' }, 'fixture');
          await beforeDispatch?.();
          batchItem.dispatch('generate', prompt, []);
          batchItem.accepted('task-' + calls.length);
        }
        calls.push(prompt);
        return { model: 'fixture', outputs: [{ buffer: makeValidPng(calls.length), mimeType: 'image/png' }] };
      },
    });
    await executor.runNode(...ids, 'source');
    if (change === 'take selection') await executor.runNode(...ids, 'source');
    const saved = await executor.runNode(...ids, 'shot');
    const { canvas: updated } = change === 'take selection'
      ? await executor.selectNodeTake(...ids, 'source', 0) : await executor.runNode(...ids, 'source');
    const shot = updated.nodes.find(n => n.id === 'shot')!;
    assert.equal(shot.data.status, 'completed');
    assert.equal(shot.data.stale, true);
    calls.length = 0;
    const result = await executor.runWorkflow(...ids, { all: true });
    assert.equal(result.job.status, 'completed');
    assert.deepEqual(calls, []);
    assert.equal(result.canvas.nodes.find(n => n.id === 'shot')?.data.lastJobId, saved.job.id);
  });
}
