import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createQuotaFixture } from './fixtures/opendesign-quota.ts';
import { makeValidPng } from './fixtures/media.ts';
import { toAssetRef } from '../server/projects/asset-paths.ts';
import { createOpenDesignTaskFailureError, OpenDesignMediaError } from '../server/providers/opendesign.ts';
import { mediaTaskError } from '../server/providers/media-recovery.ts';
import { operationFailure } from '../server/workflows/http-jobs.ts';
import { toolFailure, publicSnapshot } from '../server/mcp/tool-failure.ts';
import { classifyTrackingError } from '../shared/tracking-config.ts';
import { formatUserError } from '../web/src/utils/errorDisplay.ts';

const upstream = 'InputImageSensitiveContentDetected.PrivacyInformation';
const english = 'This image didn’t pass content review. It may contain a real person’s face. Try a different image.';
const chinese = '这张图没有通过内容审核，可能包含真人面孔，请换一张再试';

for (const [scenario, detail] of [
  ['HTTP 200 poll', { code: upstream, message: 'private.png' }],
  ['HTTP 400 submit', { error: upstream.toLowerCase(), message: 'private.png' }],
  ['explicit input image', { code: 'content_policy_violation', param: 'input_image', message: 'private.png' }],
] as const) {
  test(scenario + ' rejects unchanged images across manual and batch runs', async t => {
    const { studio, state, createVideoNode } = await createQuotaFixture(t, { videoQuota: 4 });
    const { project, canvas } = await studio.store.createProject({ name: 'Review' });
    const frame = async (red: number) => toAssetRef(await studio.store.saveAssetBuffer(project.id, {
      filename: 'frame.png', kind: 'image', role: 'first_frame', buffer: makeValidPng(red),
    }));
    const node = createVideoNode('shot', 'Shot', 'pan', { mode: 'image-to-video', inputAssets: [await frame(1)] });
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [node] });
    if (scenario === 'HTTP 400 submit') state.faultHandler = () => ({ status: 400, body: detail });
    else state.pollHandler = () => ({ status: 'failed', error: detail });
    const run = () => studio.executor.runNode(project.id, canvas.id, node.id);
    await assert.rejects(run, (error: Error) => {
      assert.equal(formatUserError(error, 'en-US'), english);
      assert.equal(formatUserError(error.message, 'zh-CN'), chinese);
      assert.equal(classifyTrackingError(error), 'content_policy');
      assert.equal(operationFailure(error)?.code, 'input_image_rejected');
      const mcp = toolFailure(error, 'generic', {});
      assert.equal(mcp.structuredContent?.code, 'input_image_rejected');
      assert.equal(mcp.structuredContent?.retryable, false);
      assert.doesNotMatch(error.message + JSON.stringify(mcp), /private.png|SensitiveContentDetected/i);
      return true;
    });
    const read = async () => (await studio.store.getCanvas(project.id, canvas.id)).nodes[0]!;
    const rejected = await read();
    assert.equal(rejected.data.errorCode, 'input_image_rejected');
    assert.match(JSON.stringify(rejected, publicSnapshot), /input_image_rejected/);
    state.pollHandler = state.faultHandler = undefined;
    rejected.data.prompt = 'tilt';
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [rejected] });
    await assert.rejects(run, { code: 'input_image_rejected' });
    const response = await studio.app.request(`/api/projects/${project.id}/canvases/${canvas.id}/nodes/shot/run?wait=1`,
      { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    assert.equal(response.status, 400);
    const body = await response.json();
    assert.equal(body.code, 'input_image_rejected');
    assert.equal(body.retryable, false);
    await assert.rejects(studio.executor.runWorkflow(project.id, canvas.id, { all: true }));
    assert.equal(state.videoAttempts.length, 1);
    const edited = await read();
    edited.data.inputAssets = [await frame(1)];
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [edited] });
    await assert.rejects(run, { code: 'input_image_rejected' });
    assert.equal(state.videoAttempts.length, 1);
    edited.data.inputAssets = [await frame(2)];
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [edited] });
    assert.equal((await run()).job.status, 'completed');
    assert.equal(state.videoAttempts.length, 2);
  });
}

test('image guidance requires explicit evidence and preserves unrelated messages', () => {
  const fail = (error: object) => createOpenDesignTaskFailureError('video', 'failed', error);
  for (const error of ['content_policy_violation', { code: 'content_policy_violation' }]) {
    const detail = mediaTaskError({ status: 'failed', error, target: 'input_image' });
    assert.equal(formatUserError(createOpenDesignTaskFailureError('video', 'failed', detail), 'en-US'), english);
  }
  for (const error of [
    fail({ code: 'InputTextSensitiveContentDetected' }),
    fail({ code: 'content_policy_violation' }),
    fail({ code: 'content_policy_violation', param: 'prompt', message: 'image' }),
  ]) assert.equal(formatUserError(error, 'en-US'), 'Content review failed. Edit the prompt or replace the reference image.');
  assert.equal(formatUserError(fail({ code: 'output_policy' }), 'en-US'),
    'The generated content did not pass safety checks. Adjust your prompt and try again.');
  assert.equal(formatUserError(new OpenDesignMediaError('video', 403,
    JSON.stringify({ error: 'content_policy_violation', prompt: upstream })), 'en-US'),
  'Content review failed. Edit the prompt or replace the reference image.');
  const ordinary = fail({ code: 'provider_error', message: 'Video task failed.' });
  assert.equal(classifyTrackingError(ordinary), 'runtime');
  assert.equal(formatUserError(ordinary, 'en-US', { context: 'node' }), 'Generation failed. Please try again.');
  for (const detail of [
    { code: upstream.split('.')[0] },
    { code: 'content_policy_violation', target: 'input_image' },
    { code: 'content_policy_violation', message: upstream },
    { code: 'content_policy_violation', details: { input_type: 'image' } },
  ]) {
    const error = new OpenDesignMediaError('video', 403, JSON.stringify({ error: detail }));
    assert.equal(formatUserError(error, 'en-US'), english);
    assert.equal(error.billing, undefined);
    assert.match(formatUserError(error, 'ja-JP'), /別の画像/);
    assert.match(formatUserError(error, 'ko-KR'), /다른 이미지/);
  }
});

test('a recovered rejection replaces the pending-order warning and blocks only the original frame', async t => {
  const { studio, state, createVideoNode } = await createQuotaFixture(t, { videoQuota: 4 });
  const { project, canvas } = await studio.store.createProject({ name: 'Recovery' });
  const frame = async (red: number) => toAssetRef(await studio.store.saveAssetBuffer(project.id, {
    filename: 'frame.png', kind: 'image', role: 'first_frame', buffer: makeValidPng(red),
  }));
  const node = createVideoNode('shot', 'Shot', 'pan', { mode: 'image-to-video', inputAssets: [await frame(1)] });
  await studio.store.updateCanvas(project.id, canvas.id, { nodes: [node] });
  const run = () => studio.executor.runNode(project.id, canvas.id, node.id);
  state.faultHandler = () => ({ status: 409, body: { code: 'request_state_unknown', task_id: 'vwt_recon_1' } });
  state.pollHandler = taskId => ({ task_id: taskId, status: 'running', phase: 'needs_reconciliation' });
  await assert.rejects(run(), { timedOut: 'needs_reconciliation' });
  const order = (await studio.store.getProject(project.id)).videoOrders![0]!;
  assert.equal(order.status, 'pending');
  state.faultHandler = undefined;
  state.pollHandler = taskId => ({ task_id: taskId, status: 'failed', error: { code: upstream } });
  const res = await studio.app.request(`/api/projects/${project.id}/video-orders/${order.id}/recover`, { method: 'POST' });
  assert.equal(res.status, 200);
  const result = await res.json();
  assert.equal(result.status, 'failed');
  assert.equal(result.code, 'input_image_rejected');
  const rejected = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0]!;
  assert.equal(rejected.data.errorCode, 'input_image_rejected');
  state.pollHandler = undefined;
  await assert.rejects(run(), { code: 'input_image_rejected' });
  assert.equal(state.videoAttempts.length, 1);
  rejected.data.inputAssets = [await frame(2)];
  await studio.store.updateCanvas(project.id, canvas.id, { nodes: [rejected] });
  assert.equal((await run()).job.status, 'completed');
  assert.equal(state.videoAttempts.length, 2);
});

test('OpenDesign error wrappers ignore image codes echoed in prompt data', () => {
  const body = { error: 'content_policy_violation', prompt: upstream };
  for (const error of [
    new OpenDesignMediaError('video', 400, JSON.stringify(body)),
    new OpenDesignMediaError('video', 422, JSON.stringify(body)),
    createOpenDesignTaskFailureError('video', 'failed', body, ' (task_id=vwt_123)'),
  ]) {
    assert.equal(formatUserError(error.message, 'en-US'), 'Content review failed. Edit the prompt or replace the reference image.');
  }
});
