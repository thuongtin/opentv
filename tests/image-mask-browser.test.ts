import { answerAppConfirmation } from './helpers/app-confirmation.ts';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { PNG } from 'pngjs';
import { createServer } from '../server/index.ts';
import { browserTestConfig } from './helpers/browser.ts';
import { manageOpenDesignFixture, reloadSavedCanvas } from './opendesign-fixture.ts';

function scene(mask = false) {
  const png = new PNG({ width: 200, height: 200 });
  for (let i = 0; i < 40000; i++) {
    const y = Math.floor(i / 200);
    const sun = Math.hypot(i % 200 - 130, y - 66) < 38;
    const color = sun ? [255, 213, 131] : y < 120 ? [194, 107, 99] : [42, 74, 90];
    png.data.set(mask ? [225, 225, 225, sun ? 0 : 255] : [...color, 255], i * 4);
  }
  return PNG.sync.write(png);
}

const prompts = { 'zh-CN': '把太阳换成月亮', 'en-US': 'Replace the sun with a moon' };
for (const locale of ['zh-CN', 'en-US'] as const) test('image mask upload, preview and clear in ' + locale, async t => {
  const { executablePath, screenshots } = browserTestConfig;
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const home = await mkdtemp(path.join(os.tmpdir(), 'mask-dock-'));
  const fixture = manageOpenDesignFixture(t, home);
  fixture.setEnvironment({ HOME: home, PATH: browserTestConfig.path, OPENTV_TELEMETRY: '0', TMPDIR: home });
  const studio = await createServer({
    projectsDir: path.join(home, 'projects'), configPath: path.join(home, 'config.json'),
    templatesPath: path.join(home, 'templates.json'), enableWatcher: false, tracking: { spmA: null },
  });
  fixture.trackStudio(studio);
  await studio.providers.updateUserSettings({ locale });
  const model = 'gpt-image-2';
  const providerId = 'studio';
  await studio.providers.upsertProvider({ id: 'opendesign-account', enabled: false });
  await studio.providers.upsertProvider({ id: providerId, name: 'Studio', baseUrl: 'https://studio.invalid/v1', apiKey: 'fixture' });
  t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [{ id: model }] }));
  const { store } = studio;
  const { project, canvas } = await store.createProject({ name: 'Sunrise' });
  const asset = await store.saveAssetBuffer(project.id, { filename: 'sunrise.png', buffer: scene(), kind: 'image' });
  const { node } = await store.addNode(project.id, canvas.id, {
    type: 'image', position: { x: 160, y: 100 }, data: { label: 'Sunrise', model, providerId,
      prompt: prompts[locale], mode: 'image-to-image', inputAssets: [asset] },
  });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await fixture.launchBrowser({ executablePath, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  page.setDefaultTimeout(20_000);
  await page.setViewport({ width: 1280, height: 860 });
  await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id, { waitUntil: 'networkidle2' });
  const selector = '.react-flow__node[data-id="' + node.id + '"]';
  await page.waitForSelector(selector);
  await page.$eval(selector, el => (el as HTMLElement).click());
  await page.waitForSelector('.otv-param-dock');
  if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-dock.png') });
  const row = '.otv-image-mask';
  const upload = await page.waitForSelector(row + ' input[type=file]');
  assert.match(await page.$eval(row, el => el.textContent!), /Studio · studio.invalid/);
  const saved = (withMask: boolean) => page.waitForResponse(res => {
    if (!res.url().endsWith('/canvases/' + canvas.id) || res.request().method() !== 'PUT' || !res.ok()) return false;
    const sent: typeof canvas = JSON.parse(res.request().postData() ?? '{}');
    const target = sent.nodes?.find(item => item.id === node.id);
    return !!target && Boolean(target.data.imageMask) === withMask;
  });
  const file = path.join(home, 'mask.png');
  await writeFile(file, scene(true));
  await page.waitForFunction(sel => (document.querySelector(sel) as HTMLImageElement)?.naturalWidth === 200, {}, row + ' > img');
  const input = await upload!.toElement('input');
  let rejectUpload = true;
  await page.setRequestInterception(true);
  page.on('request', request => {
    if (rejectUpload && request.method() === 'POST' && new URL(request.url()).pathname.endsWith('/assets')) {
      rejectUpload = false;
      return void request.respond({ status: 500, contentType: 'application/json', body: '{}' });
    }
    void request.continue();
  });
  await input.uploadFile(file);
  await page.waitForSelector('.otv-toast button');
  if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-upload-error.png') });
  assert.equal(rejectUpload, false);
  const uploadFailure = { 'en-US': 'Upload failed', 'zh-CN': '上传失败，请稍后重试' };
  assert.equal(await page.$eval('.otv-toast', el => el.textContent), uploadFailure[locale]);
  assert.equal(await page.$(row + ' button img'), null);
  await page.click('.otv-toast button');
  const attached = saved(true);
  await input.uploadFile(file);
  const preview = row + ' button img';
  await page.waitForSelector(preview);
  await page.waitForFunction(sel => (document.querySelector(sel) as HTMLImageElement)?.naturalWidth === 200, {}, preview);
  if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-mask.png') });
  assert.equal(await page.$$eval('.otv-dock-ref-thumb-clickable', els => els.length), 1);
  await attached;
  const readMask = async () => (await store.getCanvas(project.id, canvas.id)).nodes[0].data.imageMask;
  assert.equal((await readMask())?.source, asset.relativePath);
  await page.click(preview);
  await page.waitForSelector('.otv-lightbox-stage img');
  await page.keyboard.press('Escape');
  await reloadSavedCanvas(page);
  await page.setViewport({ width: 940, height: 780 });
  await page.waitForSelector(selector);
  const run = '[data-testid="dock-run-btn"]';
  await page.$eval(selector, (el, run) => {
    // Arm before selection so a CDP round trip cannot outlast the orb's throttled placement.
    const mount = new MutationObserver(() => {
      const button = document.querySelector(run + ':enabled');
      if (!button) return;
      mount.disconnect();
      const layout = new ResizeObserver(() => {
        layout.disconnect();
        const rect = button.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        document.body.dataset.firstRunHit = String(button.contains(hit));
      });
      layout.observe(button);
    });
    mount.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
    // Let the canvas commit the resized stage bounds before it anchors the new dock.
    requestAnimationFrame(() => requestAnimationFrame(() => (el as HTMLElement).click()));
  }, run);
  await page.waitForSelector(preview);
  assert.ok(await page.$eval(row, el => el.scrollWidth <= el.clientWidth + 1));
  await page.waitForSelector(run + ':enabled', { visible: true });
  await page.waitForSelector('body[data-first-run-hit]');
  assert.equal(await page.evaluate(() => document.body.dataset.firstRunHit), 'true', 'Generate must receive the click at its center');
  await page.click(run);
  await page.waitForSelector('[data-testid="app-confirmation"]');
  if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-confirm.png') });
  const disclosure = await answerAppConfirmation(page, 'cancel');
  assert.match(disclosure, /Studio · studio.invalid/);
  assert.match(disclosure, /1.*0.*1.*1/);
  const cleared = saved(false);
  await page.click(row + ' button:last-of-type');
  await cleared;
  assert.equal(await readMask(), undefined);
  await page.waitForSelector(preview, { hidden: true });

  await store.updateProject(project.id, { entities: [{ id: 'actor', name: 'Star', kind: 'character',
    description: '', visualPrompt: '', refAssetPath: asset.relativePath }] });
  await store.updateNode(project.id, canvas.id, node.id, { data: { inputAssets: [] } });
  await store.updateCanvas(project.id, canvas.id, { consistencyLock: { locked: true, characterIds: ['actor'] } });
  await reloadSavedCanvas(page);
  await page.waitForSelector(selector);
  await page.$eval(selector, el => (el as HTMLElement).click());
  await page.waitForSelector(row + ' button');
  if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-locked.png') });
  assert.equal(await page.$eval(row + ' button', button => (button as HTMLButtonElement).disabled), true);
  assert.equal(await page.$(row + ' > img'), null);
});
