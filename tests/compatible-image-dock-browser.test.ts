import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { VALID_PNG_BUFFER } from './fixtures/media.ts';
import { browserTestConfig, resolveChromeBinary } from './helpers/browser.ts';
import { createTv104Fixture } from './helpers/opendesign-workspace-fixture.ts';

test('GPT Auto hides the next tier and preserves the submitted take in both locales', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires build and Chrome');
  const { runtime, studio, apiUrl, url } = await createTv104Fixture(t);
  const model = 'gpt-image-2';
  const providerId = 'relay';
  await studio.providers.upsertProvider({
    id: providerId, kind: 'openai-compatible', enabled: true, baseUrl: apiUrl + '/relay',
    customModels: [{ id: model, providerId, providerKind: 'openai-compatible', name: model, displayName: model,
      modality: 'image', categories: ['TEXT-TO-IMAGE'], costTier: 'standard' }],
  });
  const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const screenshots = browserTestConfig.screenshots;
  if (screenshots) await mkdir(screenshots, { recursive: true });
  for (const [locale, auto, width] of [['zh-CN', '自适应', 1100], ['en-US', 'Auto', 1440]] as const) {
    await studio.providers.updateUserSettings({ locale });
    const { project, canvas } = await studio.store.createProject({ name: 'Image specs', aspectRatio: '16:9' });
    const outputAssets = [await studio.store.saveAssetBuffer(project.id, { filename: 'frame.png', buffer: VALID_PNG_BUFFER, kind: 'image' })];
    await studio.store.addNode(project.id, canvas.id, {
      id: 'shot', type: 'image', position: { x: 240, y: 160 },
      data: {
        model, providerId, mode: 'text-to-image', prompt: 'Sunlight', resolution: '1K', outputAssets,
        takeHistory: [{ id: 'take', createdAt: '', prompt: 'Sunlight', modelId: model, aspectRatio: '1:1', resolution: '2K', outputAssets }],
      },
    });
    const page = await browser.newPage();
    await page.setViewport({ width, height: 960 });
    await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
    const node = '.react-flow__node[data-id="shot"]';
    await page.waitForSelector(node);
    await page.$eval(node, el => (el as HTMLElement).click());
    await page.locator('[data-testid="dock-params-btn"]').click();
    const panel = '[data-testid="dock-params-popover"]';
    await page.waitForSelector(panel + ' [data-testid="take-specs"]');
    const capture = async (name: string) => {
      if (screenshots) await page.screenshot({ path: path.join(screenshots, `${locale}-${name}.png`) });
    };
    await capture('fixed');
    const tiles = panel + ' .otv-ratio-tile';
    assert.match(await page.$eval('[data-testid="dock-params-btn"]', el => el.textContent ?? ''), /16:9/);
    await page.$$eval(tiles, (items, label) => (items.find(el => el.textContent === label) as HTMLElement).click(), auto);
    await page.waitForFunction(label => document.querySelector('.otv-ratio-tile.active')?.textContent === label, {}, auto);
    await capture('auto');
    const rows = await page.$$eval(panel + ' .otv-form-row', els => els.map(el => el.lastElementChild?.textContent));
    assert.equal(rows.at(-1), 'auto');
    assert.ok(rows.includes('1:1 · 2K'));
    assert.equal(await page.$$eval(tiles, items => items.length), 14);
    assert.doesNotMatch(await page.$eval(panel, el => el.textContent ?? ''), /1K/);
    await page.$$eval(tiles, items => (items.find(el => el.textContent === '9:21') as HTMLElement).click());
    await page.waitForFunction(() => document.querySelector('.otv-ratio-tile.active')?.textContent === '9:21');
    assert.match(await page.$eval(panel, el => el.textContent ?? ''), /9:21 · 1K/);
    await page.close();
  }
});

test('image scenarios reconcile a newly selected edit mode and use its allowed framing', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires build and Chrome');
  const { runtime, studio, apiUrl, url } = await createTv104Fixture(t);
  const model = 'gpt-image-2';
  const providerId = 'relay';
  await studio.providers.upsertProvider({
    id: providerId, kind: 'openai-compatible', enabled: true, baseUrl: apiUrl + '/relay',
    customModels: [{ id: model, providerId, providerKind: 'openai-compatible', name: model, displayName: model,
      modality: 'image', categories: ['TEXT-TO-IMAGE'], costTier: 'standard', capabilities: {
        imageProfiles: [{ aspectRatio: '1:1', resolution: '1K' }, { aspectRatio: '21:9', resolution: '1K' }],
        imageEditProfiles: [
          { aspectRatio: '1:1', resolution: '2K' }, { aspectRatio: '16:9', resolution: '4K' },
          { aspectRatio: '4:3', resolution: '2K' },
        ],
      } }],
  });
  const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const screenshots = browserTestConfig.screenshots;
  if (screenshots) await mkdir(screenshots, { recursive: true });
  const selections = [];
  for (const [locale, scenario, source] of [
    ['zh-CN', '画面推演 - 3秒后', 'scenario'], ['en-US', 'Blocking Storyboard', 'scenario'],
    // Both presets suggest generation, but the existing reference routes the request to edits.
    ['zh-CN', '720全景', 'panorama'], ['en-US', '720° Panorama', 'panorama'],
    ['zh-CN', '故事板', 'storyboard'], ['en-US', 'Storyboard', 'storyboard'],
  ] as const) {
    await studio.providers.updateUserSettings({ locale });
    const { project, canvas } = await studio.store.createProject({ name: 'Image scenarios' });
    const reference = source === 'scenario' ? undefined : await studio.store.saveAssetBuffer(project.id, {
      filename: 'source.png', buffer: VALID_PNG_BUFFER, kind: 'image',
    });
    await studio.store.addNode(project.id, canvas.id, {
      id: 'shot', type: 'image', position: { x: 240, y: 160 },
      data: { model, providerId, prompt: 'Sunlight', ...reference
        ? { inputAssets: [reference], aspectRatio: '4:3', resolution: '2K' }
        : { aspectRatio: '1:1', resolution: '1K' } },
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 960 });
    await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
    const node = '.react-flow__node[data-id="shot"]';
    await page.waitForSelector(node);
    await page.$eval(node, el => (el as HTMLElement).click());
    await page.locator('[data-testid="dock-image-scenarios-btn"]').click();
    await page.waitForSelector('.otv-scenario-item');
    await page.$$eval('.otv-scenario-item', (items, label) =>
      (items.find(item => item.textContent === label) as HTMLElement).click(), scenario);
    await page.waitForSelector('[data-testid="dock-active-scenario-pill"]');
    const params = '[data-testid="dock-params-btn"]';
    selections.push(await page.$eval(params, el => el.textContent?.split(' · ').slice(0, 2)));
    if (screenshots) {
      await page.locator(params).click();
      await page.waitForSelector('.otv-ratio-tile');
      await page.screenshot({ path: path.join(screenshots, `${locale}-${source}.png`) });
    }
    await page.close();
  }
  assert.deepEqual(selections, [
    ['1:1', '2K'], ['16:9', '4K'],
    ['4:3', '2K'], ['4:3', '2K'],
    ['16:9', '4K'], ['16:9', '4K'],
  ]);
});
