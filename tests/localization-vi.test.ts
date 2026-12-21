import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { inlineKeys, isLimitedInlineFile } from '../web/vite-plugin-vi-inline.ts';
import { getTranslations } from '../web/src/i18n/index.ts';
import { musePoolText } from '../web/src/i18n/muse-pool.ts';
import { viCatalog } from '../web/src/i18n/vi/catalog.ts';

const root = join(fileURLToPath(import.meta.url), '../..');
const emDash = String.fromCharCode(0x2014);
const han = /\p{Script=Han}/u;

function sourceFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'i18n') sourceFiles(path, found);
    } else if (/\.tsx?$/.test(entry.name)) found.push(path);
  }
  return found;
}

function placeholders(text: string): string[] {
  return (text.match(/\{[A-Za-z0-9_]+\}|%[sd]/g) ?? []).sort();
}

test('every inline zh/en pair and Han-only literal in web/src has a Vietnamese catalog entry', () => {
  const missing: string[] = [];
  const shared = ['shared', 'web/src/i18n'].flatMap((dir) => readdirSync(join(root, dir)).map((entry) => join(root, dir, entry))).filter(isLimitedInlineFile);
  for (const file of [...sourceFiles(join(root, 'web/src')), ...shared]) {
    const code = readFileSync(file, 'utf8');
    if (!han.test(code)) continue;
    for (const key of inlineKeys(code, file)) {
      if (!(key in viCatalog)) missing.push(file.slice(root.length + 1) + ': ' + JSON.stringify(key));
    }
  }
  assert.deepEqual(missing, [], 'Add these strings to web/src/i18n/vi/catalog-*.ts');
});

test('Vietnamese catalog values keep placeholders and contain no Han text or em dash', () => {
  for (const [key, value] of Object.entries(viCatalog)) {
    assert.ok(!han.test(value), 'Han text in translation of ' + JSON.stringify(key));
    assert.ok(!value.includes(emDash), 'Em dash in translation of ' + JSON.stringify(key));
    // Vietnamese has no plural suffix, so a translation may drop a placeholder but never invent one.
    const allowed = new Set(placeholders(key));
    if (!han.test(key)) for (const token of placeholders(value)) assert.ok(allowed.has(token), 'Unknown placeholder ' + token + ' in ' + JSON.stringify(key));
  }
});

test('the Muse Pool settings card renders the Vietnamese copy in vi-VN', () => {
  const vi = getTranslations('vi-VN').musePool as unknown as Record<string, unknown>;
  const expected = musePoolText('vi-VN') as unknown as Record<string, unknown>;
  assert.notDeepEqual(Object.keys(expected), []);
  for (const key of Object.keys(expected)) {
    const value = expected[key];
    const actual = vi[key];
    if (typeof value === 'function') {
      assert.equal(String((actual as (...args: unknown[]) => unknown)(7, 9)), String((value as (...args: unknown[]) => unknown)(7, 9)), key);
    } else {
      assert.equal(actual, value, key);
      assert.notEqual(actual, (musePoolText('en-US') as unknown as Record<string, unknown>)[key], key + ' must differ from English');
      assert.equal(han.test(String(actual)), false, key + ' must not contain Han');
    }
  }
  assert.match(readFileSync(join(root, 'web/src/components/settings/MusePoolCard.tsx'), 'utf8'), /useI18n\(\)\.musePool/);
});
