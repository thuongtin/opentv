import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { createServer } from './fixtures/server.ts';
import { makeValidPng } from './fixtures/media.ts';
import { browserTestConfig, resolveChromeBinary } from './helpers/browser.ts';
import { createTv104Fixture } from './helpers/opendesign-workspace-fixture.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';

test('the Dock discloses the destination and billing before switching, preserves edits and never submits', async t => {
  const executablePath = resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const home = await mkdtemp(join(tmpdir(), 'opentv-suggest-'));
  const fixture = manageOpenDesignFixture(t, home);
  fixture.setEnvironment({ HOME: home, USERPROFILE: home, PATH: browserTestConfig.path, OPENTV_TELEMETRY: '0' });
  const studio = await createServer({
    projectsDir: join(home, 'projects'), configPath: join(home, 'config.json'), templatesPath: join(home, 'templates.json'),
    enableWatcher: false, tracking: { spmA: null }, prismCatalog: { env: 'off' },
  });
  fixture.trackStudio(studio);
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: string) => {
    calls.push(String(input));
    return Response.json({ data: String(input).includes('studio.invalid')
      ? [{ id: 'studio-image', capabilities: { edits: false } }] : [{ id: 'doubao-seedream-4-0' }] });
  });
  for (const id of ['opendesign-account', 'atlascloud']) await studio.providers.upsertProvider({ id, enabled: false });
  for (const [id, name] of [['studio', 'Studio'], ['ark-gallery', 'Gallery']]) {
    await studio.providers.upsertProvider({ id, name, apiKey: 'fixture', enabled: true, kind: 'openai-compatible', baseUrl: 'https://' + id + '.invalid/v1' });
  }
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await fixture.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  for (const locale of ['zh-CN', 'en-US'] as const) {
    await studio.providers.updateUserSettings({ locale });
    const { project, canvas } = await studio.store.createProject({ name: 'Sunset' });
    const asset = await studio.store.saveAssetBuffer(project.id, {
      buffer: makeValidPng(1), filename: 'lake.png', kind: 'image', role: 'reference',
    });
    const prompt = 'Add mountains on the horizon';
    const { node } = await studio.store.addNode(project.id, canvas.id, {
      id: 'lake', type: 'image', position: { x: 220, y: 180 },
      data: { label: 'Lake', model: 'studio-image', providerId: 'studio', mode: 'image-to-image', aspectRatio: '16:9', resolution: '2K', prompt, inputAssets: [asset] },
    });
    const page = await browser.newPage();
    page.setDefaultTimeout(12_000);
    await page.setViewport({ width: 1280, height: 860 });
    const endpoint = '/projects/' + project.id + '/canvases/' + canvas.id;
    const runs: string[] = [];
    page.on('request', req => {
      if (req.method() === 'POST' && req.url().includes('/run')) runs.push(req.url());
    });
    await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id);
    const selector = '.react-flow__node[data-id="' + node.id + '"]';
    await page.waitForSelector(selector);
    await page.$eval(selector, element => (element as HTMLElement).click());
    const banner = '[data-testid="dock-model-unavailable-banner"]';
    await page.waitForSelector(banner);
    await page.waitForSelector(banner + ' [data-testid="switch-alternative-model"]');
    const message = await page.$eval(banner, el => el.textContent);
    assert.match(message, locale === 'zh-CN'
      ? /当前渠道不支持参考图编辑。可改用 Gallery 的 doubao-seedream-4-0。.*发送至 Gallery.*计费/
      : /Try doubao-seedream-4-0 from Gallery.*assets go to Gallery.*billing/);
    await page.evaluate(() => document.fonts.ready);
    if (browserTestConfig.screenshots) await page.screenshot({ path: join(browserTestConfig.screenshots, locale + '.png') });
    await page.setViewport({ width: 980, height: 760 });
    assert.ok(await page.$eval(banner, el => el.scrollWidth <= el.clientWidth));

    const saved = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(endpoint) && r.ok());
    await page.click(banner + ' [data-testid="switch-alternative-model"]');
    await saved;
    await page.waitForSelector(banner, { hidden: true });
    const { data } = (await studio.store.getCanvas(project.id, canvas.id)).nodes[0];
    assert.equal(data.providerId, 'ark-gallery');
    assert.equal(data.model, 'doubao-seedream-4-0');
    assert.equal(data.prompt, prompt);
    assert.equal(data.aspectRatio, '16:9');
    assert.equal(data.resolution, '2K');
    assert.equal(data.inputAssets?.[0].id, asset.id);
    assert.deepEqual(runs, []);
    await page.close();
  }
  assert.ok(calls.every(call => call.endsWith('/models')));
});

for (const configured of [true, false]) {
  test(configured
    ? 'automatic discovery preserves a bare canvas model when a configured catalog fails'
    : 'a failed refresh on an unconfigured channel allows unrelated canvas fallback', async t => {
    const executablePath = resolveChromeBinary();
    if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
    const { studio, url, apiUrl, runtime } = await createTv104Fixture(t);
    const id = configured ? 'studio' : 'openai';
    const baseUrl = 'https://studio.invalid/v1';
    const localFetch = globalThis.fetch;
    let failures = 0;
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const target = input instanceof Request ? input.url : String(input);
      if (target === baseUrl + '/models') {
        failures++;
        return new Response(null, { status: 503 });
      }
      assert.equal(new URL(target).origin, apiUrl);
      return localFetch(input, init);
    });
    await studio.providers.upsertProvider({ id: 'atlascloud', enabled: false });
    await studio.providers.upsertProvider({ id, baseUrl, enabled: true, apiKey: configured ? 'fixture' : '' });
    const { project, canvas } = await studio.store.createProject({ name: 'Catalog failure' });
    await studio.store.updateCanvas(project.id, canvas.id, { nodes: [
      { id: 'image', type: 'image', position: { x: 100, y: 180 },
        data: { nodeType: 'image', label: 'Image', status: 'idle', model: 'private-image', prompt: 'Lake' } },
      { id: 'note', type: 'text', position: { x: 480, y: 180 },
        data: { nodeType: 'text', label: 'Note', status: 'idle', mode: 'manual' } },
    ], edges: [] });
    const browser = await runtime.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
    const page = await browser.newPage();
    page.setDefaultTimeout(15_000);
    // A forced refresh produces a real warning even on versions that omit automatic failures.
    if (!configured) {
      await page.setRequestInterception(true);
      page.on('request', req => {
        const target = new URL(req.url());
        if (target.pathname !== '/api/models') return void req.continue();
        target.searchParams.set('refresh', 'true');
        void req.continue({ url: target.href });
      });
    }
    const catalog = page.waitForResponse(res => new URL(res.url()).pathname === '/api/models' && res.ok());
    await page.goto(url + '/projects/' + project.id + '/canvas/' + canvas.id);
    const response = await catalog;
    const { models, warnings = [] } = await response.json();
    assert.ok(failures > 0);
    assert.ok(models.some((m: { providerId: string; modality: string }) =>
      m.providerId === 'opendesign-account' && m.modality === 'image'));
    if (configured) assert.notEqual(new URL(response.url()).searchParams.get('refresh'), 'true');
    const note = '.react-flow__node[data-id="note"] .otv-node-eyebrow-title';
    await page.waitForSelector(note);
    // Force a save even when no fallback ran. Observe the binding actually persisted by the canvas.
    const endpoint = '/projects/' + project.id + '/canvases/' + canvas.id;
    const saved = page.waitForResponse(res => res.request().method() === 'PUT' && res.url().endsWith(endpoint) &&
      res.ok() && JSON.parse(res.request().postData()!).nodes.length === 1);
    await page.locator(note).click();
    await page.keyboard.press('Delete');
    await saved;
    const [image] = (await studio.store.getCanvas(project.id, canvas.id)).nodes;
    assert.equal(image.id, 'image');
    if (configured) {
      assert.equal(image.data.model, 'private-image');
      assert.equal(image.data.providerId, undefined);
    } else {
      assert.equal(image.data.providerId, 'opendesign-account');
      assert.notEqual(image.data.model, 'private-image');
    }
    assert.ok(warnings.some((w: { providerId: string; code: string }) =>
      w.providerId === id && w.code === 'provider_catalog_failed'));
    await page.close();
  });
}
