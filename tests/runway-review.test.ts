import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { buildWorkspacePath } from '../web/src/router/paths.ts';
import { makeValidPng } from './fixtures/media.ts';
import { createServer } from './fixtures/server.ts';
import { launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

async function openReviewFixture(t: TestContext) {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) {
    t.skip('Requires Chrome and built web/dist');
    return;
  }
  const home = await mkdtemp(path.join(tmpdir(), 'runway-review-'));
  const env = t.mock.property(process, 'env');
  env.env = { PATH: env.env.PATH, SystemRoot: env.env.SystemRoot, NODE_TEST_CONTEXT: env.env.NODE_TEST_CONTEXT,
    HOME: home, USERPROFILE: home, OPENTV_HOME: home, AMR_HOME: path.join(home, '.amr'),
    OPENTV_TELEMETRY: '0', OPENTV_PRISM_ENV: 'off' };
  const studio = await createServer({ webDistDir: path.resolve('web/dist'), projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'config.json'), templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false, writeRuntimeState: false });
  t.after(async () => {
    await studio.close();
    await rm(home, { recursive: true, force: true, maxRetries: 3 });
  });
  const { store, providers } = studio;
  const providerId = 'custom-runway';
  const baseUrl = 'https://api.dev.runwayml.com/v1';
  const model = 'veo3.1';
  const models = compatibleCatalog({ providerId, baseUrl }, readCompatibleCatalog([{ id: model }]));
  const provider = { id: providerId, kind: 'openai-compatible', name: 'Runway', enabled: true, hasApiKey: true, baseUrl };
  t.mock.method(providers, 'listProviders', async () => [provider]);
  t.mock.method(providers, 'listModelsWithWarnings', async () => ({ models, warnings: [] }));
  const submit = t.mock.method(providers, 'generateVideo', async () => { throw new Error('Unexpected video request'); });
  const { project, canvas } = await store.createProject({ name: 'Runway' });
  const inputAssets = await Promise.all((['first_frame', 'end_frame'] as const).map((role, i) =>
    store.saveAssetBuffer(project.id, { filename: role + '.png', buffer: makeValidPng(50 + i), kind: 'image', role })));
  await store.addNode(project.id, canvas.id, { type: 'video', data: {
    model, providerId, inputAssets, mode: 'first-last-frame', prompt: 'Waves', aspectRatio: '1:1', durationSec: 8,
  } });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, { executablePath, args: ['--no-sandbox'] });
  return { browser, url, project, canvas, store, submit };
}

test('Runway review explains how to fix an unsupported aspect ratio without offering a different model', async t => {
  const fixture = await openReviewFixture(t);
  if (!fixture) return;
  const { browser, url, project, canvas, submit } = fixture;
  for (const [locale, hint] of [['zh-CN', /画幅比.*16:9.*9:16/], ['en-US', /aspect ratio.*16:9.*9:16/i]] as const) {
    const page = await browser.newPage();
    await page.goto(url + buildWorkspacePath(project.id, 'canvas', canvas.id) + '?lang=' + locale);
    await page.locator('.otv-bar-run-btn').click();
    await page.waitForSelector('[data-testid="run-review"]');
    const text = await page.$eval('.otv-run-row', el => el.textContent);
    assert.match(text, hint);
    assert.doesNotMatch(text, /没有匹配的模型|No matching model/);
    assert.ok(await page.$eval('[data-testid="review-run"]', el => (el as HTMLButtonElement).disabled));
    await page.close();
  }
  assert.equal(submit.mock.callCount(), 0);
});

test('run review protects the selected node from Delete and Backspace', async t => {
  const fixture = await openReviewFixture(t);
  if (!fixture) return;
  const { browser, url, project, canvas, store, submit } = fixture;
  // Keep the unsupported video settings untouched while selecting a different node.
  const { node } = await store.addNode(project.id, canvas.id, {
    type: 'text', position: { x: 700, y: 100 }, data: { label: 'Notes', prompt: 'Waves' },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(12_000);
  await page.setViewport({ width: 1600, height: 960 });
  await page.goto(url + buildWorkspacePath(project.id, 'canvas', canvas.id));
  await page.locator('.react-flow__node[data-id="' + node.id + '"] .otv-node-eyebrow-title').click();
  const selected = '.react-flow__node.selected[data-id="' + node.id + '"]';
  await page.waitForSelector(selected);
  await page.locator('.otv-bar-run-btn').click();
  const cancel = '[data-testid="review-cancel"]';
  await page.waitForSelector(cancel, { visible: true });
  await page.focus(cancel);
  assert.ok(await page.$(selected));
  await page.keyboard.press('Delete');
  await page.keyboard.press('Backspace');
  assert.equal(await page.evaluate(() =>
    (window as Window & { flushCanvasSaves?: () => Promise<boolean> }).flushCanvasSaves?.()), true);
  assert.equal((await store.getCanvas(project.id, canvas.id)).nodes.length, 2);
  assert.ok(await page.$(selected));
  assert.equal(submit.mock.callCount(), 0);
});

test('run review keeps the canvas box selection and the default key behavior', async t => {
  const fixture = await openReviewFixture(t);
  if (!fixture) return;
  const { browser, url, project, canvas, store, submit } = fixture;
  await store.addNode(project.id, canvas.id, {
    type: 'text', position: { x: 600, y: 150 }, data: { label: 'Notes', prompt: 'Waves' },
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(12_000);
  await page.setViewport({ width: 1600, height: 960 });
  await page.goto(url + buildWorkspacePath(project.id, 'canvas', canvas.id));
  await page.locator('.react-flow__node').hover();
  const pane = await page.$eval('.react-flow__pane', el => el.getBoundingClientRect().toJSON());
  // Start with the text node so selecting the video alone cannot reconcile its unsupported settings.
  await page.mouse.move(pane.right - 80, pane.top + 65);
  await page.mouse.down();
  await page.mouse.move(pane.left + 60, pane.bottom - 100, { steps: 10 });
  await page.mouse.up();
  const box = '.react-flow__nodesselection-rect';
  await page.waitForSelector(box);
  assert.equal((await page.$$('.react-flow__node.selected')).length, 2);
  await page.locator('.otv-bar-run-btn').click();
  const cancel = '[data-testid="review-cancel"]';
  await page.waitForSelector(cancel, { visible: true });
  await page.focus(cancel);
  assert.ok(await page.$(box), 'Opening review must preserve the box selection');
  const keys = await page.evaluateHandle(() => {
    const events: KeyboardEvent[] = [];
    document.activeElement!.addEventListener('keydown', event => events.push(event as KeyboardEvent));
    return events;
  });
  await page.keyboard.press('Delete');
  await page.keyboard.press('Backspace');
  assert.ok(await page.$(box), 'Deletion keys in review must preserve the box selection');
  assert.deepEqual(await keys.evaluate(events => events.map(e => e.defaultPrevented)), [false, false]);
  assert.equal((await page.$$('.react-flow__node.selected')).length, 2);
  assert.equal(submit.mock.callCount(), 0);
});
