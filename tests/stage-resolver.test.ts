import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { stageResolver } from '../desktop/scripts/stage-resolver.mjs';

async function run(version: string, env: Record<string, string> = {}) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-stage-resolver-'));
  try {
    await writeFile(path.join(root, 'package.json'), JSON.stringify({ version }));
    const file = async (_cache: string, _url: string, asset: { sha256: string; size: number }, _download?: typeof fetch) => Buffer.from(asset.sha256);
    await stageResolver('linux', 'x64', root, { file, env });
    return await readFile(path.join(root, '.stage', 'resolver', 'NOTICE.txt'), 'utf8');
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test('tag builds use the published resolver source archive', async () => {
  const notice = await run('9.9.9', { GITHUB_REF_TYPE: 'tag' });
  assert.match(notice, /https:\/\/releases\.open-design\.ai\/opentv\/desktop\/stable\/9\.9\.9\/resolver-sources\.tar/);
});

test("non-tag builds link to the injected commit resolver source script", async () => {
  const notice = await run('0.1.3', {});
  assert.match(notice, /https:\/\/github\.com\/nexu-io\/opentv\/blob\/main\/scripts\/release\/resolver-sources\.py/);
  assert.doesNotMatch(notice, /stable\/0\.1\.3/);
});
