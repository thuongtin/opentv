import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { test } from 'node:test';
import { createServer } from '../server/index.ts';
import { launchBrowser, resolveChromeBinary } from './helpers/browser.ts';
import { resolveNativeLocale } from '../desktop/src/i18n.ts';
import { desktopLocaleFallback, readPersistedDesktopPreferences } from '../desktop/src/preferences.ts';
import {
  FORK_DEFAULT_LOCALE,
  FORK_LOCALE_SHORT_LABELS,
  FORK_SELECTABLE_LOCALES,
  normalizeForkLocale,
} from '../shared/fork-defaults.ts';

test('the picker offers only VI and EN', () => {
  assert.deepEqual([...FORK_SELECTABLE_LOCALES], ['vi-VN', 'en-US']);
  assert.deepEqual(FORK_SELECTABLE_LOCALES.map(locale => FORK_LOCALE_SHORT_LABELS[locale]), ['VI', 'EN']);
  assert.equal(FORK_DEFAULT_LOCALE, 'vi-VN');
});

test('missing, unknown and system preferences resolve to vi-VN', () => {
  for (const raw of [undefined, null, '', 'system', 'xx-YY', 42, 'fr-FR']) {
    assert.equal(normalizeForkLocale(raw), 'vi-VN', String(raw));
  }
});

test('hidden locales migrate to vi-VN and English is kept', () => {
  for (const raw of ['zh-CN', 'zh', 'ja-JP', 'ko-KR']) assert.equal(normalizeForkLocale(raw), 'vi-VN', raw);
  for (const raw of ['en-US', 'en', 'en-GB']) assert.equal(normalizeForkLocale(raw), 'en-US', raw);
  assert.equal(normalizeForkLocale('vi-VN'), 'vi-VN');
});

test('desktop native locale ignores the OS language and hidden locales', () => {
  assert.equal(resolveNativeLocale('system', () => 'zh-CN'), 'vi-VN');
  assert.equal(resolveNativeLocale('system', () => 'en-US'), 'vi-VN');
  assert.equal(resolveNativeLocale('zh-CN'), 'vi-VN');
  assert.equal(resolveNativeLocale('en-US'), 'en-US');
  assert.equal(resolveNativeLocale('vi-VN'), 'vi-VN');
});

test('desktop startup fallback is vi-VN for fresh and existing profiles', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'opentv-fork-locale-'));
  try {
    const fresh = desktopLocaleFallback(dir, path.join(dir, 'config.json'), 'prod', false);
    assert.equal(fresh.locale, 'vi-VN');
    writeFileSync(path.join(dir, 'first-locale-prod'), 'zh-CN');
    assert.equal(desktopLocaleFallback(dir, path.join(dir, 'config.json'), 'prod', false).locale, 'vi-VN');
    const config = path.join(dir, 'config.json');
    writeFileSync(config, JSON.stringify({ settings: { locale: 'zh-CN' } }));
    assert.equal(normalizeForkLocale(readPersistedDesktopPreferences({ configPath: config }).locale), 'vi-VN');
    writeFileSync(config, JSON.stringify({ settings: { locale: 'en-US' } }));
    assert.equal(normalizeForkLocale(readPersistedDesktopPreferences({ configPath: config }).locale), 'en-US');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the sidebar and Settings pickers show only VI and EN, defaulting to vi-VN', async t => {
  const chrome = resolveChromeBinary();
  const webDist = path.resolve(import.meta.dirname, '../web/dist');
  if (!chrome || !existsSync(path.join(webDist, 'index.html'))) return t.skip('Requires Chrome and web/dist');
  const root = mkdtempSync(path.join(tmpdir(), 'opentv-fork-locale-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  // A saved zh-CN preference from an upstream install must open as Vietnamese.
  writeFileSync(path.join(root, 'config.json'), JSON.stringify({ settings: { locale: 'zh-CN' } }));
  const handle = await createServer({
    projectsDir: path.join(root, 'projects'), configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'), webDistDir: webDist,
    prismCatalog: { env: 'off' }, enableWatcher: false, tracking: { spmA: null },
  });
  t.after(() => handle.close());
  const { url } = await handle.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, {
    executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
  }, { pinLocale: null });
  const page = await browser.newPage();
  await page.goto(url + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="sidebar-user-btn"]');
  await page.click('[data-testid="sidebar-user-btn"]');
  await page.waitForSelector('[data-testid="locale-vi-btn"]');
  const state = await page.evaluate(() => ({
    buttons: [...document.querySelectorAll('.otv-locale-segment-btn')].map(b => `${b.textContent}${b.classList.contains('active') ? '*' : ''}`),
    zh: document.querySelector('[data-testid="locale-zh-btn"]') !== null,
    lang: document.documentElement.lang,
  }));
  assert.deepEqual(state.buttons, ['VI*', 'EN']);
  assert.equal(state.zh, false);
  assert.equal(state.lang, 'vi-VN');
  await page.goto(url + '/settings/general', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="settings-language-select"]');
  await page.click('[data-testid="settings-language-select"]');
  await page.waitForSelector('[data-testid="settings-language-select-option-en-US"]');
  const options = await page.evaluate(() => [...document.querySelectorAll('[data-testid^="settings-language-select-option-"]')]
    .map(el => el.getAttribute('data-testid')!.replace('settings-language-select-option-', '')));
  assert.deepEqual(options.sort(), ['en-US', 'vi-VN']);
});
