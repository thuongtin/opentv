import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../server/index.ts';
import { toAssetRef } from '../server/projects/asset-paths.ts';
import { imageInputKey } from '../shared/rejected-image.ts';
import { inputImageMessage } from '../shared/content-policy.ts';
import { CURATED_MODELS } from '../shared/model-presets.ts';
import { makeValidPng, VALID_PNG_BUFFER } from './fixtures/media.ts';
import { launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

test('Seedance portrait help stays optional and editing a rejected shot never resubmits it', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const root = await mkdtemp(path.join(tmpdir(), 'opentv-portrait-hint-'));
  const studio = await createServer({
    projectsDir: path.join(root, 'projects'), configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'), webDistDir: path.resolve('web/dist'), enableWatcher: false,
  });
  t.after(async () => {
    await studio.close();
    await rm(root, { recursive: true, force: true });
  });
  t.mock.method(studio.providers, 'listProviders', async () => [
    { id: 'atlascloud', kind: 'atlascloud', name: 'AtlasCloud', enabled: true, hasApiKey: true },
  ]);
  t.mock.method(studio.providers, 'listModelsWithWarnings', async () => ({ models: CURATED_MODELS, warnings: [] }));
  const { project, canvas } = await studio.store.createProject({ name: 'Portrait hint' });
  const asset = await studio.store.saveAssetBuffer(project.id, {
    filename: 'edited.png', kind: 'image', buffer: VALID_PNG_BUFFER,
    imageOrigin: { model: 'opendesign:seedream-5.0-pro', mode: 'image-to-image' },
  });
  const model = 'bytedance/seedance-2.5/image-to-video';
  const initial = await studio.store.updateCanvas(project.id, canvas.id, {
    nodes: [{ id: 'shot', type: 'video', position: { x: 100, y: 50 }, data: {
      label: 'Test shot', nodeType: 'video', mode: 'image-to-video', model, status: 'error',
      errorMessage: 'input_policy',
      inputAssets: [{ ...toAssetRef(asset), role: 'first_frame' }], prompt: 'Walk to the lift',
    } }],
  });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, { executablePath, args: ['--no-sandbox'] });
  try {
    const submissions: string[] = [];
    async function openShot() {
      const page = await (await browser.createBrowserContext()).newPage();
      await page.setViewport({ width: 1440, height: 900 });
      await page.setRequestInterception(true);
      page.on('request', req => {
        if (req.method() === 'POST' && req.url().includes('/run')) {
          submissions.push(req.url());
          void req.abort();
        } else void req.continue();
      });
      await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
      return page;
    }
    let page = await openShot();
    const edit = '[data-testid="node-edit-rejected-input"]';
    const hint = '[data-testid="dock-portrait-hint"]';
    const popup = '[data-testid="dock-portrait-hint-text"]';
    await page.locator(edit).click();
    await page.waitForFunction(() => document.activeElement?.classList.contains('otv-dock-prompt-rich'));
    await page.waitForSelector(hint, { visible: true });
    assert.equal(await page.$('[data-testid="dock-portrait-notice"],[data-testid="dock-portrait-alternative"]'), null);
    assert.equal(await page.$(popup), null);
    assert.equal(await page.$eval('[data-testid="dock-run-btn"]', el => (el as HTMLButtonElement).disabled), false);
    await page.locator(hint).hover();
    await page.waitForSelector(popup, { visible: true });
    await page.mouse.move(80, 160);
    await page.waitForSelector(popup, { hidden: true });
    await page.locator(hint).click();
    await page.waitForSelector(popup, { visible: true });
    await page.keyboard.press('Escape');
    await page.waitForSelector(popup, { hidden: true });
    await page.click('[data-testid="dock-models-btn"]');
    await page.waitForSelector('[data-testid="dock-models-popover"]', { visible: true });
    const saved = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0]!.data;
    assert.equal(saved.model, model);
    assert.equal(saved.inputAssets?.[0]?.id, asset.id);
    assert.equal(saved.prompt, 'Walk to the lift');
    await page.close();
    const shot = initial.nodes[0]!;
    shot.data.errorCode = 'input_image_rejected';
    shot.data.errorMessage = inputImageMessage;
    shot.data.rejectedImage = { key: imageInputKey(initial, shot) };
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [shot] });
    page = await openShot();
    await page.locator('[data-id="shot"]').click();
    await page.waitForSelector('[data-testid="dock-run-btn"]:disabled');
    await page.waitForSelector('.otv-node-actions button:disabled');
    assert.ok(await page.$eval('.otv-node-error-summary', span => span.scrollWidth <= span.clientWidth));
    await page.close();
    const replacement = await studio.store.saveAssetBuffer(project.id, {
      filename: 'another.png', kind: 'image', buffer: makeValidPng(42),
    });
    shot.data.inputAssets = [{ ...toAssetRef(replacement), role: 'first_frame' }];
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [shot] });
    page = await openShot();
    await page.locator('[data-id="shot"]').click();
    await page.waitForSelector('[data-testid="dock-run-btn"]:enabled');
    assert.deepEqual(submissions, []);
  } finally {
    await browser.close();
  }
});
