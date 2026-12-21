import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type { Page } from 'puppeteer-core';
import { browserTestConfig } from './browser.ts';
import { createServer } from '../../server/index.ts';
import { viCatalog } from '../../web/src/i18n/vi/catalog.ts';
import { en } from '../../web/src/i18n/index.ts';

/** Display strings that legitimately stay English in vi-VN (brand, model and protocol names). */
export const VI_ALLOWED_ENGLISH = new Set([
  'OpenTV', 'OpenDesign', 'OpenSkydive', 'Seedance', 'Muse', 'Muse Pool', 'Muse Accounts', 'Claude', 'Codex', 'Gemini', 'GPT', 'Kling', 'Sora', 'Veo',
  'API', 'URL', 'MCP', 'GPU', 'RAM', 'VRAM', 'CPU', 'macOS', 'Windows', 'Linux', 'ComfyUI', 'SGLang', 'JSON', 'FFmpeg', 'Beta', 'AI', 'ID',
]);

function leaves(node: unknown, out = new Set<string>()): Set<string> {
  if (typeof node === 'string') { if (/[A-Za-z]{3}/.test(node)) out.add(node.trim()); }
  else if (node && typeof node === 'object') for (const value of Object.values(node)) leaves(value, out);
  return out;
}

/** English display strings that have a Vietnamese translation, so seeing the English text means a miss. */
export function untranslatedEnglish(): Set<string> {
  const known = new Set<string>();
  for (const key of leaves(en)) if (!VI_ALLOWED_ENGLISH.has(key) && viCatalog[key] !== undefined && viCatalog[key] !== key) known.add(key);
  for (const [key, value] of Object.entries(viCatalog)) if (!/\p{Script=Han}/u.test(key) && key !== value && !VI_ALLOWED_ENGLISH.has(key)) known.add(key.trim());
  return known;
}

/** Visible text nodes and copy attributes on the page. */
export function collectVisibleCopy(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement;
      if (!parent || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(parent.tagName)) continue;
      const text = (node.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (text) found.push(text);
    }
    for (const el of document.querySelectorAll('[title],[aria-label],[placeholder]')) {
      for (const attr of ['title', 'aria-label', 'placeholder']) {
        const value = el.getAttribute(attr)?.replace(/\s+/g, ' ').trim();
        if (value) found.push(value);
      }
    }
    return found;
  });
}

export async function viFixture() {
  if (!browserTestConfig.executablePath || !existsSync('web/dist/index.html')) return null;
  const home = await mkdtemp(path.join(os.tmpdir(), 'vi scan '));
  const studio = await createServer({
    projectsDir: path.join(home, 'projects'), configPath: path.join(home, 'config.json'),
    templatesPath: path.join(home, 'templates.json'), enableWatcher: false, tracking: { spmA: null },
  });
  await studio.providers.updateUserSettings({ locale: 'vi-VN' });
  const { project, canvas } = await studio.store.createProject({ name: 'Scan' });
  await studio.store.addNode(project.id, canvas.id, { type: 'text', position: { x: 200, y: 200 }, data: { label: 'Node' } });
  const { url } = await studio.listen(0, '127.0.0.1');
  return { studio, url, project, canvas, home };
}
