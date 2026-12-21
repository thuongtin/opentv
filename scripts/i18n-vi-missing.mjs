// Lists English inline strings (opposite a Han literal in a conditional) that have no Vietnamese catalog entry.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inlineKeys, isLimitedInlineFile } from '../web/vite-plugin-vi-inline.ts';
import { viCatalog } from '../web/src/i18n/vi/catalog.ts';

const root = join(fileURLToPath(import.meta.url), '../..');
const srcDir = join(root, 'web/src');
const files = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) { if (entry.name !== 'i18n') walk(path); }
    else if (/\.tsx?$/.test(entry.name)) files.push(path);
  }
})(srcDir);
for (const dir of ['shared', 'web/src/i18n']) {
  for (const entry of readdirSync(join(root, dir))) {
    const path = join(root, dir, entry);
    if (isLimitedInlineFile(path)) files.push(path);
  }
}

const missing = new Map();
for (const file of files) {
  const code = readFileSync(file, 'utf8');
  if (!/\p{Script=Han}/u.test(code)) continue;
  for (const key of inlineKeys(code, file)) {
    if (!(key in viCatalog) && !missing.has(key)) missing.set(key, relative(root, file));
  }
}
const asJson = process.argv.includes('--json');
if (asJson) console.log(JSON.stringify([...missing].map(([key, file]) => ({ key, file })), null, 1));
else for (const [key, file] of missing) console.log(`${file}\t${JSON.stringify(key)}`);
console.error(`missing: ${missing.size}`);
process.exitCode = missing.size ? 1 : 0;
