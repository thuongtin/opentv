import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { runwayModel } from '../shared/runway.ts';
import { buildWorkspacePath } from '../web/src/router/paths.ts';
import { createServer } from './fixtures/server.ts';
import { makeValidPng } from './fixtures/media.ts';
import { browserTestConfig, launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

test('HD Image Upscale switches a batch to one Runway image and confirms the real dimensions before dispatch', async t => {
  const executablePath = browserTestConfig.executablePath ?? resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires Chrome and built web/dist');
  const home = await mkdtemp(path.join(os.tmpdir(), 'otv-upscale-ui-'));
  const env = t.mock.property(process, 'env');
  env.env = { PATH: env.env.PATH, SystemRoot: env.env.SystemRoot, NODE_TEST_CONTEXT: env.env.NODE_TEST_CONTEXT,
    TMPDIR: os.tmpdir(), HOME: home, USERPROFILE: home, OPENTV_HOME: home, AMR_HOME: home,
    OPENTV_TELEMETRY: '0', OPENTV_PRISM_ENV: 'off' };
  const studio = await createServer({ webDistDir: path.resolve('web/dist'), projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'config.json'), templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false, writeRuntimeState: false });
  t.after(async () => {
    await studio.close();
    await rm(home, { force: true, recursive: true, maxRetries: 3 });
  });
  const { store, providers } = studio;
  await providers.updateUserSettings({ locale: 'en-US' });
  await providers.upsertProvider({ id: 'opendesign-account', enabled: false });
  await providers.upsertProvider({ id: 'atlascloud', enabled: false });
  await providers.upsertProvider({ id: runwayModel.providerId, enabled: true, apiKey: 'offline', name: 'Studio Channel' });
  const { project, canvas } = await store.createProject({ name: 'Studio' });
  const asset = await store.saveAssetBuffer(project.id, { filename: 'source.png', kind: 'image',
    buffer: makeValidPng(80, 80, 80, 480, 320), source: 'uploaded', role: 'reference', mimeType: 'image/png' });
  const { node } = await store.addNode(project.id, canvas.id, { type: 'image',
    data: { mode: 'image-to-image', batchCount: 4, resolution: '2K', label: 'Magnific', inputAssets: [asset] } });
  const calls: string[] = [];
  const resumed = Promise.withResolvers<void>();
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    if (String(input).includes('runwayml.com')) calls.push(String(input));
    if (calls.length === 4) resumed.resolve();
    if (calls.length > 1 && String(input).endsWith('/image_upscale')) return Response.json({ id: 'accepted' });
    if (String(input).endsWith('/tasks/accepted')) return new Response(null, { status: 404 });
    throw new Error('Offline');
  });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, { executablePath, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1280, height: 860 });
    await page.goto(url + buildWorkspacePath(project.id, 'canvas', canvas.id), { waitUntil: 'networkidle2' });
    const click = (selector: string) => page.locator(selector).click();
    await click('.react-flow__node[data-id="' + node.id + '"] .otv-empty-try-row:last-child');
    await click('[data-testid="dock-params-btn"]');
    await page.waitForSelector('.otv-spec-section');
    await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.otv-spec-section button')]
      .find(item => item.textContent === '4×')!.click());
    await click('[data-testid="dock-params-btn"]');
    await click('[data-testid="dock-run-btn"]');
    const dialog = '[data-testid="run-review"]';
    await page.waitForSelector(dialog, { visible: true, timeout: 12000 });
    const text = await page.$eval(dialog, el => el.textContent ?? '');
    for (const expected of ['Studio Channel', 'api.dev.runwayml.com', '1 original image', '4×', '1920 × 1280 px']) {
      assert.ok(text.includes(expected), text);
    }
    await click('[data-testid="review-cancel"]');
    assert.equal(calls.length, 0);
    const saved = (await store.getCanvas(project.id, canvas.id)).nodes[0].data;
    assert.deepEqual([saved.providerId, saved.batchCount, saved.resolution, saved.outscale], [runwayModel.providerId, 1, undefined, 4]);
    // Simulate a lost response to an approved POST, then reopen review on the same image.
    await click('[data-testid="dock-run-btn"]');
    await click('[data-testid="review-run"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="run-review"]'));
    await page.waitForFunction(() => document.querySelector('.react-flow__node')?.textContent?.includes('unconfirmed'));
    await click('[data-testid="dock-run-btn"]');
    await page.waitForSelector('[data-testid="review-retry"]', { visible: true });
    const disabled = () => page.$eval('[data-testid="review-run"]', el => (el as HTMLButtonElement).disabled);
    assert.equal(await disabled(), true);
    await click('[data-testid="review-retry"]');
    assert.equal(await disabled(), false);
    assert.equal(calls.length, 1);
    await click('[data-testid="review-run"]');
    await page.waitForFunction(() => document.querySelector('.react-flow__node')?.textContent?.includes('Generation failed'));
    await click('[data-testid="dock-run-btn"]');
    const retry = '[data-testid="review-retry"]';
    await page.waitForSelector(retry, { visible: true });
    assert.equal(await disabled(), false);
    assert.equal(await page.$eval(retry, el => (el as HTMLInputElement).checked), false);
    assert.match(await page.$eval(dialog, el => el.textContent ?? ''), /No new image will be sent/);
    await click(retry);
    assert.match(await page.$eval(dialog, el => el.textContent ?? ''), /Review the image and destination/);
    await click(retry);
    await click('[data-testid="review-run"]');
    await page.waitForFunction(() => !document.querySelector('[data-testid="run-review"]'));
    await page.waitForFunction(() => document.querySelector('.react-flow__node')?.textContent?.includes('Generation failed'));
    await resumed.promise;
    assert.deepEqual(calls.map(url => url.split('/').at(-1)), ['image_upscale', 'image_upscale', 'accepted', 'accepted']);
  } finally {
    await page.close();
  }
});
