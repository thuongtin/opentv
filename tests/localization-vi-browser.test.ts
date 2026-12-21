import assert from 'node:assert/strict';
import test from 'node:test';
import { browserTestConfig, launchBrowser } from './helpers/browser.ts';
import { collectVisibleCopy, untranslatedEnglish, viFixture } from './helpers/vi-ui-scan.ts';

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
      for (const text of new Set(copy)) if (known.has(text)) misses.push(`${route}: ${text}`);
      await page.close();
    }
    assert.deepEqual(misses, [], `untranslated copy in vi-VN:\n${misses.join('\n')}`);
  } finally {
    await browser.close();
    await fixture.studio.close?.();
  }
});
