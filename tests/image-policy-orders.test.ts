import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { eventBus } from '../server/events.ts';
import { toAssetRef } from '../server/projects/asset-paths.ts';
import { unchangedRejectedImage } from '../shared/rejected-image.ts';
import { classifyTrackingError } from '../shared/tracking-config.ts';
import type { CanvasDocument } from '../shared/types.ts';
import { formatUserError } from '../web/src/utils/errorDisplay.ts';
import { makeValidPng } from './fixtures/media.ts';
import { createQuotaFixture } from './fixtures/opendesign-quota.ts';

const upstream = 'InputImageSensitiveContentDetected.PrivacyInformation';
const generic = 'Content review failed. Edit the prompt or replace the reference image.';

async function shot(t: TestContext, withImage = true) {
  const { studio, state, createVideoNode } = await createQuotaFixture(t, { videoQuota: 4 });
  const { project, canvas } = await studio.store.createProject({ name: 'Review' });
  const frame = async (red: number) => toAssetRef(await studio.store.saveAssetBuffer(project.id, {
    filename: 'frame.png', kind: 'image', role: 'first_frame', buffer: makeValidPng(red),
  }));
  const node = createVideoNode('shot', 'Shot', 'pan', withImage
    ? { mode: 'image-to-video', inputAssets: [await frame(1)] } : {});
  await studio.store.updateCanvas(project.id, canvas.id, { nodes: [node] });
  const read = async () => (await studio.store.getCanvas(project.id, canvas.id)).nodes[0]!;
  const run = () => studio.executor.runNode(project.id, canvas.id, node.id);
  const order = async () => (await studio.store.getProject(project.id)).videoOrders![0]!;
  const recover = async () => studio.executor.recoverVideoOrder(project.id, (await order()).id);
  const change = async (red: number) => {
    const edited = await read();
    edited.data.inputAssets = [await frame(red)];
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [edited] });
  };
  const pending = async () => {
    state.pollFailure = { status: 403, body: { error: 'forbidden', message: 'Moderation service unavailable' } };
    await assert.rejects(run);
    assert.equal((await order()).status, 'pending');
    await assert.rejects(recover);
    assert.equal((await order()).status, 'pending');
    state.pollFailure = undefined;
  };
  return { state, read, run, order, recover, change, pending, canvas };
}

for (const status of [400, 403, 422]) {
  test('poll HTTP ' + status + ' closes an explicitly rejected order and accepts a new frame', async t => {
    const { state, run, order, change } = await shot(t);
    state.pollFailure = { status, body: { error: { code: upstream } } };
    await assert.rejects(run, { code: 'input_image_rejected' });
    assert.equal((await order()).status, 'failed');
    state.pollFailure = undefined;
    await change(2);
    assert.equal((await run()).job.status, 'completed');
    assert.equal(state.videoAttempts.length, 2);
  });

  test('recover HTTP ' + status + ' ends only an explicit policy rejection', async t => {
    const { state, read, order, recover, pending } = await shot(t);
    await pending();
    state.pollFailure = { status, body: { error: 'invalid_request', prompt: upstream } };
    await assert.rejects(recover);
    assert.equal((await order()).status, 'pending');
    state.pollFailure = { status, body: { error: 'content_policy_violation', param: 'input_image' } };
    assert.equal((await recover()).status, 'failed');
    assert.equal((await order()).status, 'failed');
    assert.equal((await read()).data.errorCode, 'input_image_rejected');
    assert.equal(state.videoAttempts.length, 1);
  });
}

test('an unqualified AMR content_policy_violation keeps the generic prompt and permits another run', async t => {
  const { state, run, order, read } = await shot(t);
  state.pollFailure = { status: 400, body: { error: 'content_policy_violation' } };
  await assert.rejects(run, error => formatUserError(error, 'en-US') === generic);
  assert.equal((await order()).status, 'failed');
  assert.equal((await read()).data.rejectedImage, undefined);
  state.pollFailure = undefined;
  assert.equal((await run()).job.status, 'completed');
});

test('a changed frame proceeds in the same run after recovering an old rejected order', async t => {
  const { state, pending, run, change, order } = await shot(t);
  await pending();
  const old = await order();
  await change(2);
  state.pollHandler = id => id === old.taskId ? { status: 'failed', error: { code: upstream } } : undefined;
  assert.equal((await run()).job.status, 'completed');
  assert.equal(state.videoAttempts.length, 2);
});

test('a reimport of the rejected frame disables Run through the updated canvas event', async t => {
  const { state, run, change, canvas, read } = await shot(t);
  state.faultHandler = () => ({ status: 400, body: { error: upstream } });
  await assert.rejects(run, { code: 'input_image_rejected' });
  state.faultHandler = undefined;
  await change(1);
  assert.equal(unchangedRejectedImage(canvas, await read()), false);
  const events: CanvasDocument[] = [];
  t.after(eventBus.subscribe(event => {
    if (event.type === 'canvas:updated' && event.canvasId === canvas.id) {
      events.push((event.payload as { canvas: CanvasDocument }).canvas);
    }
  }));
  await assert.rejects(run, { code: 'input_image_rejected' });
  assert.equal(state.videoAttempts.length, 1);
  const update = events.at(-1);
  assert.ok(update);
  assert.ok(unchangedRejectedImage(update, update.nodes[0]!));
});

test('a text-only task has no rejected image snapshot or permanent lock', async t => {
  const { state, run, read } = await shot(t, false);
  state.faultHandler = () => ({ status: 400, body: { error: upstream } });
  await assert.rejects(run, { code: 'input_image_rejected' });
  assert.equal((await read()).data.rejectedImage, undefined);
  state.faultHandler = undefined;
  assert.equal((await run()).job.status, 'completed');
});

test('a different path for the same bytes cannot bypass an order rejected during recovery', async t => {
  const { state, pending, run, change, read, canvas } = await shot(t);
  await pending();
  await change(1);
  state.pollFailure = { status: 422, body: { error: upstream } };
  await assert.rejects(run, { code: 'input_image_rejected' });
  assert.equal(state.videoAttempts.length, 1);
  assert.ok(unchangedRejectedImage(canvas, await read()));
});

test('HTTP 200 AMR rejection without param leaves the image editable and unlocked', async t => {
  const { state, run, read } = await shot(t);
  state.pollHandler = () => ({ status: 'failed', error: { code: 'content_policy_violation' } });
  await assert.rejects(run, error => formatUserError(error, 'en-US') === generic);
  const rejected = await read();
  assert.equal(rejected.data.rejectedImage, undefined);
  assert.equal(formatUserError(rejected.data.errorMessage, 'en-US'), generic);
  state.pollHandler = undefined;
  assert.equal((await run()).job.status, 'completed');
});

test('ambiguous poll diagnostics cannot close the order or permit a second charge', async t => {
  const { state, run, order, recover } = await shot(t);
  state.pollFailure = { status: 400, body: { error: 'invalid_request', message: 'Check moderation configuration' } };
  await assert.rejects(run);
  assert.equal((await order()).status, 'pending');
  state.pollFailure = { status: 422, body: { error: 'invalid_request', message: 'Unknown field ' + upstream } };
  await assert.rejects(recover);
  assert.equal((await order()).status, 'pending');
  assert.equal(state.videoAttempts.length, 1);
});

for (const status of [400, 422]) {
  test('unconfirmed HTTP ' + status + ' poll diagnostics stay generic and private', async t => {
    const { state, run, order } = await shot(t);
    const message = 'OpenDesign task poll HTTP ' + status;
    state.pollFailure = { status, body: { error: 'invalid_request', message: 'Check moderation configuration for private.png' } };
    await assert.rejects(run, error => {
      assert.ok(error instanceof Error);
      assert.deepEqual({ message: error.message, category: classifyTrackingError(error) },
        { message, category: classifyTrackingError(new Error(message)) });
      return true;
    });
    assert.equal((await order()).status, 'pending');
  });
}

test('recovery recognizes the image refusal in an input_policy error message', async t => {
  const { state, pending, recover, read, canvas } = await shot(t);
  await pending();
  state.pollFailure = { status: 422, body: { error: { code: 'input_policy', message: upstream } } };
  assert.equal((await recover()).status, 'failed');
  const node = await read();
  assert.equal(node.data.errorCode, 'input_image_rejected');
  assert.ok(unchangedRejectedImage(canvas, node));
});
