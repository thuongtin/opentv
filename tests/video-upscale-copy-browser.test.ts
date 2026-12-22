import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { validationMessage } from '../shared/node-validation.ts';
import { runwayVideoModel } from '../shared/runway.ts';
import { fluxVideo } from '../shared/video-upscale.ts';
import { getTranslations } from '../web/src/i18n/index.ts';
import { buildWorkspacePath } from '../web/src/router/paths.ts';
import { createServer } from './fixtures/server.ts';
import { browserTestConfig, launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

const locales = ['zh-CN', 'en-US', 'ja-JP', 'ko-KR'] as const;

test('video upscale copy distinguishes sending a file from sharing a link in every locale', () => {
  assert.equal(validationMessage('video_upscale_unsupported', 'zh-CN'), '当前渠道暂不支持视频高清放大，请选择支持视频高清放大的模型。');
  assert.equal(validationMessage('video_upscale_unsupported', 'en-US'), 'This channel does not support video upscaling. Choose a video upscaler.');
  const copy = locales.map(locale => getTranslations(locale).videoUpscale);
  assert.equal(copy[0].local, '使用一段本地 MP4，最长 30 秒，编码后不超过 5 MB，会发送给该渠道。不使用临时上传。');
  assert.equal(copy[1].local, 'Use one local MP4, up to 30 seconds and 5 MB after encoding. It is sent to this channel. No temporary uploads.');
  assert.match(copy[2].local, /チャンネルに送信/);
  assert.match(copy[3].local, /채널로 전송/);
  for (const hint of copy) {
    assert.match(hint.local, /30.*5 MB/);
  }
  for (const code of ['video_upscale_unsupported', 'video_upscale_url', 'video_upscale_single'] as const) {
    assert.equal(new Set(locales.map(locale => validationMessage(code, locale))).size, locales.length);
  }
});

for (const locale of locales) test('upscale dock only promises local files stay private for OpenRouter in ' + locale, async t => {
  const executablePath = browserTestConfig.executablePath ?? resolveChromeBinary();
  if (!executablePath || !existsSync('web/dist/index.html')) return t.skip('Requires Chrome and built web/dist');
  const home = await mkdtemp(path.join(tmpdir(), 'otv-upscale-copy-'));
  const env = t.mock.property(process, 'env');
  env.env = { PATH: env.env.PATH, SystemRoot: env.env.SystemRoot, NODE_TEST_CONTEXT: env.env.NODE_TEST_CONTEXT,
    TMPDIR: tmpdir(), HOME: home, USERPROFILE: home, OPENTV_HOME: home, AMR_HOME: home,
    OPENTV_TELEMETRY: '0', OPENTV_PRISM_ENV: 'off' };
  const studio = await createServer({ webDistDir: path.resolve('web/dist'), projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'config.json'), templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false, writeRuntimeState: false });
  t.after(async () => {
    await studio.close();
    await rm(home, { force: true, recursive: true, maxRetries: 3 });
  });
  const { store, providers } = studio;
  await providers.updateUserSettings({ locale });
  await providers.upsertProvider({ id: 'opendesign-account', enabled: false });
  await providers.upsertProvider({ id: 'atlascloud', enabled: false });
  await providers.upsertProvider({ id: runwayVideoModel.providerId, enabled: true, apiKey: 'offline' });
  await providers.upsertProvider({ id: 'router', kind: 'openai-compatible', name: 'Router',
    baseUrl: 'https://openrouter.ai/api/v1', enabled: true, apiKey: 'offline' });
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    if (String(input).endsWith('/videos/models')) return Response.json({ data: [{ id: fluxVideo,
      input_modalities: [{ type: 'video' }], upscale_factor: { min: 1.5, max: 3 } }] });
    if (String(input).endsWith('/models')) return Response.json({ data: [] });
    throw new Error('Offline');
  });
  const { project, canvas } = await store.createProject({ name: 'Video' });
  const { url } = await studio.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, { executablePath, args: ['--no-sandbox'] });
  const copy = getTranslations(locale).videoUpscale;
  for (const link of [false, true]) {
    const { node } = await store.addNode(project.id, canvas.id, { type: 'video', position: { x: link ? 500 : 0, y: 0 },
      data: { mode: 'upscale', takeHistory: [{ id: 'clip', createdAt: new Date().toISOString(),
        prompt: '', ...(link ? {} : { upscaleNeedsReview: true }) }], ...(link ? { model: fluxVideo, providerId: 'router', outscale: 2 }
        : { model: runwayVideoModel.id, providerId: runwayVideoModel.providerId, resolution: '720p' }) } });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 860 });
    await page.goto(url + buildWorkspacePath(project.id, 'canvas', canvas.id), { waitUntil: 'networkidle2' });
    const selector = '.react-flow__node[data-id="' + node.id + '"]';
    await page.waitForSelector(selector);
    await page.$eval(selector, el => (el as HTMLElement).click());
    await page.waitForSelector('.otv-param-dock');
    const dock = await page.$eval('.otv-param-dock', el => el.textContent ?? '');
    assert.equal(dock.includes(copy.checkOutput), !link);
    await page.locator('[data-testid="dock-params-btn"]').click();
    await page.waitForSelector('.otv-spec-section');
    const text = await page.$eval('.otv-spec-panel', el => el.textContent ?? '');
    assert.equal(text.includes(copy.local), !link, text);
    assert.equal(text.includes(copy.linkHint), link, text);
    assert.equal(/不会上传|stay on this device|アップロードされません|업로드하지 않습니다/.test(text), link, text);
    assert.equal(Boolean(await page.$('[data-testid="upscale-url"]')), link);
    await page.close();
  }
});
