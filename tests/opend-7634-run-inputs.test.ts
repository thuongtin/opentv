import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import type { HTTPRequest, Page } from 'puppeteer-core';
import { createServer } from '../server/index.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { CURATED_MODELS } from '../shared/model-presets.ts';
import { makeValidPng } from './fixtures/media.ts';
import { browserTestConfig, resolveChromeBinary } from './helpers/browser.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';

async function runWhileSaving(page: Page, canvasId: string) {
  const saving = (r: HTTPRequest) => r.method() === 'PUT' && r.url().endsWith('/canvases/' + canvasId);
  const preflight = (r: HTTPRequest) => r.url().includes('/runPreflight-');
  await page.setRequestInterception(true);
  const intercept = (r: HTTPRequest) => {
    if (!saving(r) && !preflight(r)) void r.continue();
  };
  page.on('request', intercept);
  const put = page.waitForRequest(saving);
  await page.locator('.otv-dock-prompt-input').click();
  await page.keyboard.type('R');
  const pending = await put;
  const validating = page.waitForRequest(preflight);
  await page.locator('.otv-node-actions button:first-child').click();
  const module = await validating;
  // Finish the real PUT after runNode captures the document but before validation resumes.
  await pending.continue();
  assert.equal(await page.evaluate(() =>
    (window as Window & { flushCanvasSaves?: () => Promise<boolean> }).flushCanvasSaves?.()), true);
  await module.continue();
  page.off('request', intercept);
  await page.setRequestInterception(false);
}

async function selectUntypedWebp(page: Page) {
  await page.$eval('input[type=file]:has(+ [data-run-input="first_frame"])', async input => {
    const canvas = document.createElement('canvas');
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/webp'));
    if (blob?.type !== 'image/webp') throw new Error('Expected WebP support');
    const transfer = new DataTransfer();
    transfer.items.add(new File([blob], 'frame.webp'));
    (input as HTMLInputElement).files = transfer.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
}

for (const scenario of ['prompt', 'first', 'both', 'last-only', 'conflict', 'conflict-same', 'explicit', 'autosave', 'empty-mime']) {
  test(`OPEND-7634: repair blocked ${scenario} input without submitting`, async t => {
    const executablePath = resolveChromeBinary();
    if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
    const home = await mkdtemp(join(tmpdir(), 'opentv-run-inputs-'));
    const fixture = manageOpenDesignFixture(t, home);
    fixture.setEnvironment({ HOME: home, PATH: browserTestConfig.path, OPENTV_TELEMETRY: '0' });
    const studio = await createServer({
      projectsDir: join(home, 'projects'), configPath: join(home, 'config.json'),
      templatesPath: join(home, 'templates.json'), enableWatcher: false, writeRuntimeState: false, tracking: { spmA: null },
    });
    fixture.trackStudio(studio);
    const { project, canvas } = await studio.store.createProject({ name: 'Storyboard' });
    const type = scenario === 'prompt' ? 'image' : 'video';
    const providerId = 'custom-runway';
    const model = 'veo3.1';
    const conflict = scenario.startsWith('conflict');
    const frameModel = 'sand-ai/magi-2/image-to-video';
    if (scenario === 'conflict-same') {
      const models = CURATED_MODELS.filter(m => m.id === frameModel).map(m => ({ ...m, supportsReferenceImages: true }));
      t.mock.method(studio.providers, 'listModelsWithWarnings', async () => ({ models, warnings: [] }));
    }
    const inputAssets = conflict ? await Promise.all([10, 80, 150].map(color =>
      studio.store.saveAssetBuffer(project.id, { filename: color + '.png', buffer: makeValidPng(color, 120, 150), kind: 'image' })
    )) : [];
    if (scenario === 'explicit') {
      const baseUrl = 'https://api.dev.runwayml.com/v1';
      const models = compatibleCatalog({ providerId, baseUrl }, readCompatibleCatalog([{ id: model }]));
      t.mock.method(studio.providers, 'listProviders', async () => [
        { id: providerId, kind: 'openai-compatible', name: 'Runway', enabled: true, hasApiKey: true, baseUrl },
      ]);
      t.mock.method(studio.providers, 'listModelsWithWarnings', async () => ({ models, warnings: [] }));
      inputAssets.push(await studio.store.saveAssetBuffer(project.id, {
        filename: 'ref.png', buffer: makeValidPng(100, 50, 60), kind: 'image', role: 'reference',
      }));
    }
    if (scenario === 'last-only') {
      const last = await studio.store.saveAssetBuffer(project.id, {
        filename: 'end.png', buffer: makeValidPng(10, 10, 40), kind: 'image',
      });
      inputAssets.push({ ...last, role: 'end_frame' });
    }
    await studio.store.updateCanvas(project.id, canvas.id, {
      nodes: [{
        id: 'shot', type, position: { x: 0, y: 0 },
        data: {
          label: 'Shot 1', nodeType: type, status: 'idle', aspectRatio: '16:9', inputAssets,
          mode: type === 'image' ? 'text-to-image' :
            ['first', 'autosave', 'empty-mime'].includes(scenario) ? 'image-to-video' : 'first-last-frame',
          ...(conflict ? { model: frameModel } : {}),
          ...(scenario === 'explicit' ? { model, providerId } : {}),
        },
      }], edges: [],
    });
    const { url } = await studio.listen(0, '127.0.0.1');
    const browser = await fixture.launchBrowser({ executablePath, args: ['--no-sandbox'] });
    const page = await browser.newPage();
    page.setDefaultTimeout(12000);
    await page.setViewport({ width: 1280, height: 800 });
    const locale = 'en-US';
    const runs: string[] = [];
    page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/run')) runs.push(r.url()); });
    await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id + '?lang=' + locale, { waitUntil: 'networkidle2' });
    if (scenario !== 'prompt' && scenario !== 'both') {
      await page.locator('.otv-node-eyebrow-title').click();
      if (scenario === 'autosave') await runWhileSaving(page, canvas.id);
      if (scenario === 'last-only') await page.locator('.otv-node-actions button:first-child').click();
      if (['first', 'explicit', 'empty-mime'].includes(scenario)) await page.locator('[data-testid="dock-run-btn"]:enabled').click();
    } else {
      await page.locator('.otv-bar-run-btn:enabled').click();
      await page.waitForSelector('.otv-workflow-errors');
    }
    await page.waitForSelector('.otv-param-dock');
    await page.waitForFunction(lang => document.documentElement.lang.startsWith(lang.slice(0, 2)), {}, locale);
    if (browserTestConfig.screenshots) {
      await page.waitForNetworkIdle({ idleTime: 600 });
      await page.screenshot({ path: join(browserTestConfig.screenshots, locale + '-' + scenario + '.png') });
    }
    const highlighted = '[data-run-input]';
    const checkFocus = async (target: string) => {
      await page.waitForFunction(value => {
        const input = document.activeElement?.closest('[data-run-input]');
        return input?.getAttribute('data-run-input') === value && getComputedStyle(input).outlineStyle === 'solid';
      }, {}, target);
    };
    if (scenario === 'prompt') {
      await checkFocus('prompt');
      await page.keyboard.type('A rainy street');
      await page.waitForSelector(highlighted, { hidden: true });
      assert.equal(await page.$eval('.otv-dock-prompt-input', el => el.textContent), 'A rainy street');
    } else if (conflict) {
      const button = '[data-testid="dock-frame-conflict"] button';
      assert.ok(await page.$(button));
      const preview = await page.$eval(button, el => {
        const hint = el.parentElement?.querySelector('small');
        return hint && { text: hint.textContent, below: hint.getBoundingClientRect().top >= el.getBoundingClientRect().bottom };
      });
      const saved = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/canvases/' + canvas.id)
        && !!r.request().postData()?.includes('reference-to-video') && r.ok());
      await page.locator(button).click();
      await saved;
      await page.waitForSelector('[data-testid="dock-frame-conflict"]', { hidden: true });
      assert.match(await page.$eval('[data-testid="dock-modes-btn"]', el => el.textContent ?? ''), /全能参考|Reference/);
      assert.equal((await page.$$('.otv-dock-ref-thumb')).length, 3);
      const next = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0].data.model;
      if (scenario === 'conflict-same') {
        assert.equal(next, frameModel);
        assert.equal(preview, null);
      } else {
        assert.ok(next && next !== frameModel);
        const label = await page.$eval('[data-testid="dock-models-btn"] .otv-dock-inline-label', el => el.textContent);
        assert.deepEqual(preview, { text: 'Will switch to ' + label, below: true });
      }
    } else {
      await checkFocus('first_frame');
      const saved = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/canvases/' + canvas.id)
        && !!r.request().postData()?.includes('first_frame') && r.ok());
      if (scenario === 'empty-mime') {
        await selectUntypedWebp(page);
      } else {
        const file = join(home, 'frame.png');
        await writeFile(file, makeValidPng());
        const [chooser] = await Promise.all([page.waitForFileChooser(), page.locator('[data-run-input="first_frame"]').click()]);
        await chooser.accept([file]);
      }
      await saved;
      const data = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0].data;
      assert.deepEqual(data.inputAssets?.map(a => a.role),
        scenario === 'last-only' ? ['end_frame', 'first_frame'] :
          scenario === 'explicit' ? ['reference', 'first_frame'] : ['first_frame']);
      if (scenario === 'both' || scenario === 'explicit') await checkFocus('end_frame');
      else assert.equal(await page.$(highlighted), null);
    }
    assert.deepEqual(runs, []);
  });
}
