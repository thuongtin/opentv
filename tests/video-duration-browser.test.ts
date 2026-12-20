import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { CURATED_MODELS } from '../shared/model-presets.ts';
import { browserTestConfig, resolveChromeBinary } from './helpers/browser.ts';
import { createTv104Fixture } from './helpers/opendesign-workspace-fixture.ts';

const WEB_DIST_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'web', 'dist');

test('PR-682: AtlasCloud video duration controls follow HappyWan and Seedance descriptors', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync(path.join(WEB_DIST_DIR, 'index.html'))) return t.skip('Requires build and Chrome');
  const screenshots = browserTestConfig.screenshots?.trim();
  const { runtime, studio, apiUrl, url } = await createTv104Fixture(t);
  await studio.providers.upsertProvider({
    id: 'atlascloud', kind: 'atlascloud', enabled: true, baseUrl: `${apiUrl}/atlas`, apiKey: randomUUID(),
  });
  const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const happywan = CURATED_MODELS.find(model => model.id === 'alibaba/happywan/image-to-video')!;
  const seedance = CURATED_MODELS.find(model => model.id === 'bytedance/seedance-2.5/image-to-video')!;
  const happywanMax = Math.max(...(happywan.capabilities?.durations ?? []));
  const seedanceMax = Math.max(...(seedance.capabilities?.durations ?? []));
  const capture = async (page: Awaited<ReturnType<typeof browser.newPage>>, filename: string) => {
    if (!screenshots) return;
    await mkdir(screenshots, { recursive: true });
    await page.screenshot({ path: path.join(screenshots, filename) });
  };
  const openDock = async (model: string, name: string) => {
    const { project, canvas } = await studio.store.createProject({ name });
    await studio.store.addNode(project.id, canvas.id, {
      id: 'video', type: 'video', position: { x: 240, y: 180 },
      data: {
        label: 'Video', nodeType: 'video', status: 'idle', model, providerId: 'atlascloud',
        mode: 'image-to-video', prompt: 'waves', aspectRatio: '9:16', resolution: '720p', durationSec: 5,
      },
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(15_000);
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
    await page.waitForSelector('.react-flow__node[data-id="video"]');
    await page.$eval('.react-flow__node[data-id="video"]', element => (element as HTMLElement).click());
    await page.waitForSelector('[data-testid="dock-models-btn"]');
    return page;
  };
  const expectCost = async (page: Awaited<ReturnType<typeof browser.newPage>>, duration: number) => {
    await page.waitForFunction(expected => {
      const readout = document.querySelector('.otv-spec-readout')?.textContent ?? '';
      return readout.trim() === `${expected}s` && document.querySelector('[data-testid="dock-run-btn"]')?.textContent?.trim() === '生成';
    }, {}, duration);
    return Number((await page.$eval('.otv-dock-cost', element => element.textContent?.trim() ?? '')).replace(/[^0-9.]/g, ''));
  };
  const setDuration = async (page: Awaited<ReturnType<typeof browser.newPage>>, duration: number) => {
    const selector = '[data-testid="dock-params-popover"] input[type="range"]';
    const min = Number(await page.$eval(selector, element => element.getAttribute('min') ?? '0'));
    await page.$eval(selector, element => (element as HTMLElement).focus());
    await page.keyboard.press('Home');
    for (let value = min; value < duration; value++) await page.keyboard.press('ArrowRight');
  };

  const happyPage = await openDock(happywan.id, 'AtlasCloud HappyWan');
  await happyPage.locator('[data-testid="dock-params-btn"]').click();
  await happyPage.waitForSelector('[data-testid="dock-params-popover"] input[type="range"]');
  assert.equal(await happyPage.$eval('[data-testid="dock-params-popover"] input[type="range"]', element => element.getAttribute('max')), '45');
  assert.equal(happywanMax, 45);
  await capture(happyPage, 'happywan-duration-max.png');
  await setDuration(happyPage, 5);
  const happy5 = await expectCost(happyPage, 5);
  await capture(happyPage, 'happywan-5s-quote.png');
  await setDuration(happyPage, 20);
  const happy20 = await expectCost(happyPage, 20);
  await capture(happyPage, 'happywan-20s-quote.png');
  assert.ok(happy5 > 0);
  assert.ok(Math.abs(happy20 / happy5 - 4) < 0.001, `expected 20s quote to be 4x 5s quote, got ${happy5} and ${happy20}`);
  await happyPage.close();

  const seedancePage = await openDock(seedance.id, 'AtlasCloud Seedance 2.5');
  await seedancePage.locator('[data-testid="dock-params-btn"]').click();
  await seedancePage.waitForSelector('[data-testid="dock-params-popover"] input[type="range"]');
  assert.equal(await seedancePage.$eval('[data-testid="dock-params-popover"] input[type="range"]', element => element.getAttribute('max')), '30');
  assert.equal(seedanceMax, 30);
  await capture(seedancePage, 'seedance-duration-max.png');
  await seedancePage.close();
});
