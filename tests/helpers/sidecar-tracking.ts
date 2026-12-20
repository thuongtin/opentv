import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { it } from 'node:test';
import { sidecarFailure, recordCleanup } from '../../desktop/src/sidecar-failure.ts';
import { createSessionHealth } from '../../desktop/src/sessionHealth.ts';
import { OpenTvTracker } from '../../server/tracking.ts';
import { startMockCollector } from './tracking-collector.ts';

it('adds bounded sidecar facts only to a live sidecar-stage failure', async t => {
  const collector = await startMockCollector();
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-sidecar-health-'));
  const tracker = new OpenTvTracker({
    configFilePath: path.join(dir, 'config.json'), endpoint: collector.url, environment: 'test',
    forceAllowInTests: true, env: {}, flushIntervalMs: 60_000,
  });
  t.after(async () => {
    await tracker.shutdown();
    await collector.close();
    await rm(dir, { recursive: true, force: true });
  });
  const error = sidecarFailure('disconnect', Error('private-example'), { startupErrno: 'EADDRINUSE' });
  recordCleanup(error, 'term', { signal: 'SIGKILL' });
  for (const stage of ['sidecar', 'window', 'untrusted', 'cancel']) {
    const health = createSessionHealth(tracker, dir, '0.1.4', 'stable', { warm: true });
    health.electronReady();
    if (stage === 'window') health.sidecarReady();
    if (stage === 'cancel') health.cancelLaunch();
    await health.failed(stage === 'untrusted' ? Object.assign(Error(), { sidecar_failure: 'private-example' }) : error);
    health.end();
  }
  await tracker.flush();
  const launches = collector.events.filter(e => e.event === 'desktop_launch_finished');
  assert.equal(launches.length, 3);
  assert.partialDeepStrictEqual(launches[0].properties, {
    launch_type: 'cold', startup_type: 'warm', outcome: 'failure', failure_stage: 'sidecar', error_category: 'runtime',
    sidecar_failure: 'disconnect', sidecar_exit: 'SIGKILL', sidecar_errno: 'EADDRINUSE',
    sidecar_cleanup: 'abnormal', sidecar_stop_action: 'term',
  });
  for (const event of launches.slice(1)) assert.equal(event.properties?.sidecar_failure, undefined);
  assert.ok(!JSON.stringify(launches).includes('private-example'));
});
