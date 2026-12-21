import assert from 'node:assert/strict';
import test from 'node:test';
import { browserTestConfig, launchBrowser } from './helpers/browser.ts';
import { collectVisibleCopy, untranslatedEnglish, viFixture } from './helpers/vi-ui-scan.ts';

// Han text that stays on purpose: the Chinese entry of the language picker.
const HAN_ALLOWED = /^(中文|简体中文|繁體中文)$/;
const HAN = /\p{Script=Han}/u;
// Count lines such as "11 scenes · 3 interactions" are built from arguments, so no catalog key lists them.
const ENGLISH_COUNT = /\b\d+ (scenes?|interactions?|endings?)\b/;

const SETTINGS = ['account', 'providers', 'local-h3', 'defaults', 'local', 'mcp', 'general', 'appearance', 'privacy', 'help', 'about'];

test('main routes in vi-VN show no English copy that has a Vietnamese translation', { timeout: 240_000 }, async (t) => {
  const fixture = await viFixture();
  if (!fixture) { t.skip('CHROME_PATH or web/dist is missing'); return; }
  const known = untranslatedEnglish();
  const browser = await launchBrowser(t, { executablePath: browserTestConfig.executablePath, args: ['--no-sandbox', '--disable-gpu'] }, { pinLocale: null });
  try {
    const routes = [
      '/', '/projects', '/assets', '/mcp-hub', '/plugins', '/pricing', '/usage', '/skills', '/remake', '/interactive', '/featured',
      ...SETTINGS.map((s) => `/settings/${s}`),
      `/projects/${fixture.project.id}/canvas/${fixture.canvas.id}`,
    ];
    const misses: string[] = [];
    const hanMisses: string[] = [];
    for (const route of routes) {
      const page = await browser.newPage();
      await page.setViewport({ width: 1440, height: 900 });
      await page.goto(fixture.url + route, { waitUntil: 'networkidle2' }).catch((error: unknown) => { misses.push(`${route}: navigation failed: ${String(error)}`); });
      await new Promise((resolve) => setTimeout(resolve, 800));
      if (route.includes('/canvas/')) {
        await page.mouse.click(700, 500, { button: 'right' });
        await new Promise((resolve) => setTimeout(resolve, 300));
      }
      const copy = await collectVisibleCopy(page);
      for (const text of new Set(copy)) {
        if (known.has(text)) misses.push(`${route}: ${text}`);
        if (ENGLISH_COUNT.test(text)) misses.push(`${route}: ${text}`);
        if (HAN.test(text) && !HAN_ALLOWED.test(text)) hanMisses.push(`${route}: ${text}`);
      }
      await page.close();
    }
    assert.deepEqual(misses, [], `untranslated copy in vi-VN:\n${misses.join('\n')}`);
    assert.deepEqual(hanMisses, [], `Han text left in vi-VN:\n${hanMisses.join('\n')}`);
  } finally {
    await browser.close();
    await fixture.studio.close?.();
  }
});

test('a bundled interactive film opened in vi-VN shows no untranslated English in the studio chrome', { timeout: 120_000 }, async (t) => {
  const fixture = await viFixture();
  if (!fixture) { t.skip('CHROME_PATH or web/dist is missing'); return; }
  const known = untranslatedEnglish();
  const browser = await launchBrowser(t, { executablePath: browserTestConfig.executablePath, args: ['--no-sandbox', '--disable-gpu'] }, { pinLocale: null });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1440, height: 900 });
    await page.goto(`${fixture.url}/interactive`, { waitUntil: 'networkidle2' });
    await page.waitForSelector('[data-testid="interactive-template-fork-road"]', { timeout: 15_000 });
    await page.click('[data-testid="interactive-template-fork-road"]');
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const copy = await collectVisibleCopy(page);
    const misses = [...new Set(copy)].filter((text) => known.has(text) || ENGLISH_COUNT.test(text));
    assert.deepEqual(misses, [], `untranslated copy in the interactive studio:\n${misses.join('\n')}`);
    const script = await page.evaluate(() => document.body.innerText);
    assert.doesNotMatch(script, /\p{Script=Han}/u, 'the story script of a bundled template must be translated in vi-VN');
  } finally {
    await browser.close();
    await fixture.studio.close?.();
  }
});
