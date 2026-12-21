import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { findTelemetryDsn, telemetryBuildOptions } from './telemetry-guard.mjs';
import { lockLocalBuildTelemetry } from '../src/localTelemetryLock.ts';

const dsn = 'https://0123456789abcdef0123456789abcdef@o1.ingest.example.invalid/42';

test('self-built packages ignore Sentry build variables', () => {
  const env = { OPENTV_SENTRY_DSN: dsn, OPENTV_SENTRY_NATIVE_REPORTS: '1' };
  assert.deepEqual(telemetryBuildOptions(env, 'none'), { dsn: '', nativeReports: false });
  assert.deepEqual(telemetryBuildOptions(env, 'stable'), { dsn, nativeReports: true });
});

test('local build guard finds an embedded DSN in any bundle and masks its key', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-telemetry-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'chunks'));
  await writeFile(path.join(dir, 'main.mjs'), 'const endpoint = "https://tracert.example.invalid/t/events";');
  assert.deepEqual(await findTelemetryDsn([dir, path.join(dir, 'missing')]), []);
  await writeFile(path.join(dir, 'chunks', 'a.js'), 'const d=' + JSON.stringify(dsn) + ';');
  const hits = await findTelemetryDsn([dir]);
  assert.equal(hits.length, 1);
  assert.match(hits[0], /a\.js: https:\/\/\*\*\*@o1\.ingest\.example\.invalid\/42$/);
  assert.doesNotMatch(hits[0], /0123456789abcdef/);
});

test('local packages force telemetry off before trackers read the environment', () => {
  const env = { OPENTV_TELEMETRY: '1', OPENTV_TRACERT_ENV: 'test', OPENTV_TRACERT_ENDPOINT: 'https://x.example.invalid' };
  assert.equal(lockLocalBuildTelemetry('none', env), true);
  assert.deepEqual(env, { OPENTV_TELEMETRY: '0', DO_NOT_TRACK: '1' });
  const signed = { OPENTV_TELEMETRY: '1' };
  assert.equal(lockLocalBuildTelemetry('stable', signed), false);
  assert.equal(lockLocalBuildTelemetry('test', signed), false);
  assert.deepEqual(signed, { OPENTV_TELEMETRY: '1' });
});
