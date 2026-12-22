import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import type { Page } from 'puppeteer-core';
import { createServer } from '../server/index.ts';
import { browserTestConfig } from './helpers/browser.ts';
import { makeValidWav } from './fixtures/media.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';

const tid = (id: string) => `[data-testid="${id}"]`;

function fixtureEnvironment(root: string): NodeJS.ProcessEnv {
  return {
    HOME: root, USERPROFILE: root, TEMP: root, TMP: root, TMPDIR: root,
    PATH: browserTestConfig.path, OPENTV_TELEMETRY: '0',
  };
}

test('the transcription fixture isolates Windows and Unix home and temporary paths', () => {
  const root = path.join(os.tmpdir(), 'transcription-fixture');
  const env = fixtureEnvironment(root);
  for (const key of ['HOME', 'USERPROFILE', 'TEMP', 'TMP', 'TMPDIR']) assert.equal(env[key], root, key);
});

async function startStudio(t: TestContext, executablePath: string) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'otv-transcribe-'));
  const fixture = manageOpenDesignFixture(t, root);
  fixture.setEnvironment(fixtureEnvironment(root));
  const studio = await createServer({
    projectsDir: path.join(root, 'projects'), configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'), enableWatcher: false, tracking: { spmA: null },
  });
  fixture.trackStudio(studio);
  await studio.providers.upsertProvider({ id: 'opendesign-account', enabled: false });
  await studio.providers.upsertProvider({
    id: 'studio', name: 'Studio', kind: 'openai-compatible', baseUrl: 'https://speech.example/v1', apiKey: 'fixture',
  });
  const transcript = 'A train arrives at the station.';
  const posts: string[] = [];
  const catalog = { fail: false };
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    if (String(url).endsWith('/models')) return catalog.fail ? new Response(null, { status: 503 }) : Response.json({ data: [
      { id: 'whisper-1', architecture: { input_modalities: ['audio'], output_modalities: ['text'] } },
      { id: 'tts-1', architecture: { input_modalities: ['text'], output_modalities: ['speech'] } },
    ] });
    if (init?.method === 'POST') posts.push(String(url));
    return Response.json({ text: transcript });
  });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await fixture.launchBrowser({ executablePath, args: ['--no-sandbox', '--disable-gpu'] });
  const audio = path.join(root, 'interview.wav');
  await writeFile(audio, makeValidWav());
  return { studio, url, browser, audio, catalog, posts, transcript };
}

test('home file transcription previews one destination and appends once without launching a project', async t => {
  const { executablePath, screenshots } = browserTestConfig;
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const { studio, url, browser, audio, posts, transcript } = await startStudio(t, executablePath);
  for (const locale of ['en-US', 'zh-CN'] as const) {
    await studio.providers.updateUserSettings({ locale });
    const page = await browser.newPage();
    page.setDefaultTimeout(15_000);
    await page.setViewport({ width: 1280, height: 820 });
    await page.evaluateOnNewDocument(() => {
      Object.defineProperty(navigator, 'clipboard', { value: {
        writeText: async (text: string) => { document.body.dataset.copied = text; },
      } });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    const click = (id: string) => page.locator(tid(id)).click();
    const capture = async (name: string) => {
      if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-' + name + '.png') });
    };
    const draft = tid('home-composer-input');
    await page.locator(draft + '[data-draft-ready="true"]').fill('Scene 1');
    await click('home-import-menu');
    await page.waitForSelector(tid('home-import-zip'), { visible: true });
    await capture('after');
    await click('home-transcribe');
    const input = await page.waitForSelector(tid('transcription-file'));
    assert.ok(input);
    await (await input.toElement('input')).uploadFile(audio);
    const confirm = tid('transcription-confirm');
    assert.ok(await page.$eval(confirm, button => button.matches(':disabled')));
    await click('transcription-channel');
    await click('transcription-channel-option-studio');
    await click('transcription-model');
    assert.equal(await page.$(tid('transcription-model-option-tts-1')), null);
    await click('transcription-model-option-whisper-1');
    await page.waitForSelector(confirm + ':enabled');
    const review = await page.$eval(tid('file-transcription') + ' [role="status"]', el => el.textContent);
    assert.match(review ?? '', /1 (audio file|个音频文件).*Studio.*speech\.example.*whisper-1/);
    await capture('confirm');
    assert.deepEqual(posts, []);
    await page.$eval(confirm, el => { (el as HTMLElement).click(); (el as HTMLElement).click(); });
    await page.waitForSelector(tid('transcript'));
    assert.deepEqual(posts, ['https://speech.example/v1/audio/transcriptions']);
    await capture('result');
    await page.locator(tid('file-transcription') + ' .otv-modal-footer button:first-child').click();
    await page.waitForFunction(value => document.body.dataset.copied === value, {}, transcript);
    await click('transcription-insert');
    assert.equal(await page.$eval(draft, el => (el as HTMLTextAreaElement).value), 'Scene 1\n' + transcript);
    assert.equal(new URL(page.url()).pathname, '/');
    await page.close();
    posts.length = 0;
  }
});

// Hold only the provider list. A concurrent catalog request can finish first.
async function holdProviders(page: Page) {
  const release = await page.evaluateHandle(() => {
    let resume: (fail: boolean) => void;
    const original = window.fetch;
    const state = document.body.dataset;
    window.fetch = async (url, init) => {
      if (String(url).includes('/file-transcription/models')) state.catalog = state.refresh ?? 'missing';
      if (!String(url).endsWith('/providers')) return original(url, init);
      state.refresh = 'pending';
      const failed = await new Promise<boolean>((resolve, reject) => {
        resume = resolve;
        init?.signal?.addEventListener('abort', () => {
          state.refresh = 'aborted';
          reject(init.signal?.reason);
        }, { once: true });
      });
      if (failed) return new Response(null, { status: 503 });
      const response = await original(url, init);
      state.refresh = 'complete';
      return response;
    };
    return (fail: boolean) => resume(fail);
  });
  return async (fail = false) => {
    await page.waitForFunction(() => document.body.dataset.refresh || document.body.dataset.catalog);
    assert.equal(await page.evaluate(() => document.body.dataset.refresh), 'pending');
    await release.evaluate((resume, fail) => resume(fail), fail);
  };
}

for (const reason of ['unavailable', 'stale'] as const) {
  test('single-channel discovery retries in place when ' + reason + ' without sending the file', async t => {
    const { executablePath, screenshots } = browserTestConfig;
    if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
    const { studio, url, browser, audio, catalog, posts } = await startStudio(t, executablePath);
    for (const locale of ['en-US', 'zh-CN'] as const) {
      await t.test(locale, async child => {
        await studio.providers.updateUserSettings({ locale });
        await studio.providers.upsertProvider({ id: 'studio', name: 'Studio' });
        const page = await browser.newPage();
        child.after(() => page.close());
        await page.setViewport({ width: 1280, height: 820 });
        const click = (id: string) => page.locator(tid(id)).click();
        const requests: string[] = [];
        page.on('request', request => {
          if (request.url().includes('/file-transcription')) requests.push(request.method());
        });
        await page.goto(url, { waitUntil: 'domcontentloaded' });
        await click('home-import-menu');
        await click('home-transcribe');
        const input = await page.waitForSelector(tid('transcription-file'));
        assert.ok(input);
        await (await input.toElement('input')).uploadFile(audio);
        await click('transcription-channel');
        catalog.fail = reason === 'unavailable';
        if (reason === 'stale') await studio.providers.upsertProvider({ id: 'studio', name: 'Updated Studio' });
        await click('transcription-channel-option-studio');
        await page.waitForSelector(tid('file-transcription') + ' [role="alert"]');
        if (screenshots) await page.screenshot({ path: path.join(screenshots, locale + '-' + reason + '.png') });
        const model = tid('transcription-model');
        const confirm = tid('transcription-confirm');
        assert.ok(await page.$eval(model, el => el.matches(':disabled')));
        assert.ok(await page.$eval(confirm, el => el.matches(':disabled')));
        assert.deepEqual(requests, ['GET']);
        assert.ok(await page.$(tid('transcription-retry')));
        catalog.fail = false;
        if (reason === 'unavailable') await studio.providers.upsertProvider({ id: 'studio', name: 'Updated Studio' });
        const release = await holdProviders(page);
        await click('transcription-retry');
        await release();
        await page.waitForSelector(model + ':enabled');
        assert.equal(await page.evaluate(() => document.body.dataset.catalog), 'complete');
        assert.ok(await page.$eval(confirm, el => el.matches(':disabled')));
        await click('transcription-model');
        await click('transcription-model-option-whisper-1');
        await page.waitForSelector(confirm + ':enabled');
        const dialog = await page.$eval(tid('file-transcription'), el => el.textContent);
        assert.match(dialog ?? '', /interview\.wav/);
        assert.match(dialog ?? '', /Updated Studio.*speech\.example.*whisper-1/);
        assert.deepEqual(requests, ['GET', 'GET']);
        assert.deepEqual(posts, []);
      });
    }
  });
}

test('a rejected confirmation refreshes channels before reselection without a second upload', async t => {
  const { executablePath } = browserTestConfig;
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const { studio, url, browser, audio, posts } = await startStudio(t, executablePath);
  const page = await browser.newPage();
  const click = (id: string) => page.locator(tid(id)).click();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await click('home-import-menu');
  await click('home-transcribe');
  const input = await page.waitForSelector(tid('transcription-file'));
  assert.ok(input);
  await (await input.toElement('input')).uploadFile(audio);
  await click('transcription-channel');
  await click('transcription-channel-option-studio');
  await click('transcription-model');
  await click('transcription-model-option-whisper-1');
  await studio.providers.upsertProvider({ id: 'studio', name: 'Renamed' });
  const release = await holdProviders(page);
  const rejected = page.waitForResponse(r => r.url().endsWith('/file-transcription') && r.status() === 400);
  await click('transcription-confirm');
  await rejected;
  await page.waitForSelector(tid('file-transcription') + ' [role="alert"]');
  assert.equal(await page.evaluate(() => document.body.dataset.refresh), 'pending');
  await release();
  await click('transcription-channel');
  await click('transcription-channel-option-studio');
  await page.waitForSelector(tid('transcription-model') + ':enabled');
  assert.match(await page.$eval(tid('transcription-channel'), el => el.textContent ?? ''), /Renamed/);
  assert.equal(await page.$(tid('transcription-retry')), null);
  assert.deepEqual(posts, []);
});

test('failed refresh stops discovery and switching or closing cancels a pending retry', async t => {
  const { executablePath } = browserTestConfig;
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires web build and Chrome');
  const { studio, url, browser, catalog, posts } = await startStudio(t, executablePath);
  await studio.providers.upsertProvider({
    id: 'second', name: 'Second', kind: 'openai-compatible', baseUrl: 'https://second.example', apiKey: 'fixture',
  });
  const page = await browser.newPage();
  const click = (id: string) => page.locator(tid(id)).click();
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await click('home-import-menu');
  await click('home-transcribe');
  await click('transcription-channel');
  catalog.fail = true;
  await click('transcription-channel-option-studio');
  await page.waitForSelector(tid('transcription-retry'));
  catalog.fail = false;
  const release = await holdProviders(page);
  await click('transcription-retry');
  await release(true);
  await page.waitForSelector(tid('transcription-retry'));
  assert.equal(await page.evaluate(() => document.body.dataset.catalog), undefined);
  await click('transcription-retry');
  await click('transcription-channel');
  await click('transcription-channel-option-second');
  await page.waitForSelector(tid('transcription-model') + ':enabled');
  assert.equal(await page.evaluate(() => document.body.dataset.catalog), 'aborted');
  catalog.fail = true;
  await click('transcription-channel');
  await click('transcription-channel-option-studio');
  await page.waitForSelector(tid('transcription-retry'));
  await page.evaluate(() => { delete document.body.dataset.catalog; });
  await click('transcription-retry');
  await page.waitForFunction(() => document.body.dataset.refresh === 'pending');
  await page.locator(tid('file-transcription') + ' .otv-modal-footer button:first-child').click();
  await page.waitForFunction(() => document.body.dataset.refresh === 'aborted');
  assert.equal(await page.evaluate(() => document.body.dataset.catalog), undefined);
  assert.deepEqual(posts, []);
});
