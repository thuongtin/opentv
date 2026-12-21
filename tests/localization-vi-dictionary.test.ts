import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

// Leaves that stay identical in vi-VN on purpose: brand and product names, words Vietnamese
// borrows unchanged, and model-facing prompts. Any other English leaf means an upstream sync
// added dictionary copy without a catalog entry in web/src/i18n/vi/catalog-*.ts.
const INTENTIONALLY_ENGLISH = new Set([
  'app.localKeys', 'app.name', 'home.model', 'home.video', 'modals.canvasDelete.nodeCountSingle',
  'modals.canvasDelete.tabOrderLabel', 'modelDeclaration.types.video', 'openskydive.duplexSceneInstructions',
  'seedanceBanner.prompt', 'seedanceBanner.wordmarkBrand', 'workspace.canvasMode', 'workspace.canvasPrefix',
  'workspace.storyboardMode',
]);

function untranslated(en: unknown, vi: unknown, path = '', out: string[] = []) {
  if (typeof en === 'string') {
    if (en === vi && /[A-Za-z]{3}/.test(en)) out.push(path);
  } else if (typeof en === 'function' && typeof vi === 'function') {
    const args = Array.from({ length: Math.max(en.length, 4) }, (_, index) => `{${index}}`);
    try {
      const source = en(...args);
      if (typeof source === 'string' && source === vi(...args) && /[A-Za-z]{3}/.test(source)) out.push(path + '()');
    } catch (error) {
      void error; // Leaves that need structured arguments are covered by explicit vi overrides.
    }
  } else if (en && typeof en === 'object' && vi && typeof vi === 'object') {
    for (const key of Object.keys(en)) {
      untranslated((en as Record<string, unknown>)[key], (vi as Record<string, unknown>)[key], path ? path + '.' + key : key, out);
    }
  }
  return out;
}

test('every English dictionary leaf has a Vietnamese translation in vi-VN', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { getTranslations } = await vite.ssrLoadModule('/src/i18n/index.ts');
  const missing = untranslated(getTranslations('en-US'), getTranslations('vi-VN')).filter(key => !INTENTIONALLY_ENGLISH.has(key));
  assert.deepEqual(missing, []);
});
