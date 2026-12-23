import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { toAssetRef } from '../server/projects/asset-paths.ts';
import { inputImageMessage } from '../shared/content-policy.ts';
import { unchangedRejectedImage } from '../shared/rejected-image.ts';
import type { CanvasNode } from '../shared/types.ts';
import { makeValidPng } from './fixtures/media.ts';
import { createQuotaFixture } from './fixtures/opendesign-quota.ts';
import { launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

const actions = '#adapt-shot-card-1 .adp-prod-shot-actions';
const retryAll = '.adp-prod-error-bar button';
for (const [action, selector, count] of [
  ['retry one shot', actions + ' button:first-child', 1],
  ['switch models', actions + ' button:last-child', 1],
  ['retry failed shots', retryAll, 1],
  ['preview two shots', '[data-testid="adapt-run-preview-btn"]', 2],
  ['resume all shots', '[data-testid="adapt-run-full-btn"]', 3],
] as const) {
  test('adaptation can ' + action + ' after replacing a rejected first frame on the canvas', async t => {
    const executablePath = resolveChromeBinary();
    if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
    const { studio, state, createVideoNode } = await createQuotaFixture(t, { videoQuota: 3, extraVideoModels: ['happywan'] });
    const { project, canvas } = await studio.store.createProject({ name: 'Frame replacement' });
    await studio.store.updateProject(project.id, { tags: ['adaptation'] });
    const asset = await studio.store.saveAssetBuffer(project.id, {
      filename: 'first.png', kind: 'image', buffer: makeValidPng(60),
    });
    const frame: CanvasNode = {
      id: 'adapt-shot-1-img', type: 'image', position: { x: 0, y: 0 },
      data: { label: 'Frame', nodeType: 'image', mode: 'text-to-image', model: 'opendesign:nano-banana-3',
        providerId: 'opendesign-account', prompt: 'Forest', status: 'completed', outputAssets: [toAssetRef(asset)] },
    };
    const clips = [1, 2, 3].map(num => {
      const clip = createVideoNode('adapt-shot-' + num + '-vid', 'Clip', 'Pan ' + num,
        num === 1 ? { mode: 'image-to-video' } : {});
      clip.position = { x: 480, y: (num - 1) * 400 };
      return clip;
    });
    const video = clips[0]!;
    await studio.store.updateCanvas(project.id, canvas.id, {
      nodes: [frame, ...clips], edges: [{ id: 'first', source: frame.id, target: video.id, targetHandle: 'first_frame' }],
    });
    state.faultHandler = () => ({ status: 400, body: { error: 'InputImageSensitiveContentDetected.PrivacyInformation' } });
    await assert.rejects(studio.executor.runNode(project.id, canvas.id, video.id), { code: 'input_image_rejected' });
    state.faultHandler = undefined;
    const read = () => studio.store.getCanvas(project.id, canvas.id);
    const rejected = await read();
    const failed = rejected.nodes.find(n => n.id === video.id)!;
    assert.ok(unchangedRejectedImage(rejected, failed));
    const { url } = await studio.listen(0, '127.0.0.1');
    const browser = await launchBrowser(t, { executablePath, args: ['--no-sandbox'] });
    try {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 960 });
      // Only the adaptation review metadata is stubbed. Both runs go through the local server and executor.
      await page.setRequestInterception(true);
      page.on('request', req => {
        if (!req.url().includes('/api/remake/adapt/review?')) return void req.continue();
        void req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({
          analysis: { id: 'review', title: 'Review', characters: [], suggestions: [], shots: [] },
          activeRunId: 'run', workflow: { runId: 'run', projectId: project.id, canvasId: canvas.id, adaptedTitle: 'Test shot',
            workspacePath: '/projects/' + project.id + '/canvas/' + canvas.id, characters: [], scenes: [],
            shots: clips.map(clip => ({ title: clip.data.label, dialogue: '', durationSec: 5, characterIds: [] })) },
        }) });
      });
      await page.goto(url + '/remake?session=review&run=run');
      await page.waitForSelector(actions + ' button');
      assert.equal(await page.$eval(actions, el => el.textContent), '去画布调整内容');
      await page.click(actions + ' button');
      await page.locator('[data-id="adapt-shot-1-img"].react-flow__node').click();
      await page.locator('[data-testid="dock-run-btn"]:enabled').click();
      await t.waitFor(async () => {
        const current = (await read()).nodes.find(n => n.id === frame.id)!.data;
        assert.equal(current.status, 'completed');
        assert.ok(current.outputAssets?.[0] && current.outputAssets[0].id !== asset.id);
      }, { timeout: 30_000 });
      await page.goBack();
      await page.waitForSelector(actions + ' button');
      const changed = await read();
      const shot = changed.nodes.find(n => n.id === video.id)!;
      assert.equal(shot.data.status, 'error');
      assert.equal(shot.data.errorCode, 'input_image_rejected');
      assert.equal(shot.data.errorMessage, inputImageMessage);
      assert.deepEqual(shot.data.rejectedImage, failed.data.rejectedImage);
      assert.equal(unchangedRejectedImage(changed, shot), false);
      assert.equal(state.videoAttempts.length, 1);
      assert.match(await page.$eval(actions, el => el.textContent), /重试这一镜/);
      await page.waitForSelector(actions + ' button:nth-child(2):enabled');
      assert.equal(await page.$eval(retryAll, el => el.textContent), '一键重试失败项');
      await page.locator(selector + ':enabled').click();
      for (let i = 1; i <= count; i++) {
        await page.waitForSelector('#adapt-shot-card-' + i + '[data-state="done"]');
      }
      const result = await read();
      const completed = result.nodes.filter(n => n.type === 'video' && n.data.status === 'completed');
      assert.deepEqual(completed.map(n => n.id), clips.slice(0, count).map(n => n.id));
      assert.equal(state.imageTasks, 1);
      assert.equal(state.videoAttempts.length, count + 1);
      if (action === 'switch models') assert.match(state.videoAttempts[1]!.model, /happywan/i);
    } finally {
      await browser.close();
    }
  });
}
