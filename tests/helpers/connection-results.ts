import assert from 'node:assert/strict';
import { it } from 'node:test';
import { BUILTIN_LOCAL_AGENTS } from '../../server/agents/discovery.ts';
import { autoConnectResult, inspectionResult, observeConnection } from '../../server/connection-tracking.ts';
import { sanitizeTrackingProperties } from '../../shared/tracking-config.ts';
import { OpenTvTracker } from '../../server/tracking.ts';

function recorder() {
  const events: Record<string, unknown>[] = [];
  const tracker = new OpenTvTracker({ spmA: null });
  tracker.capture = (event, props) => {
    assert.equal(event, 'agent_connect_finished');
    assert.deepEqual(sanitizeTrackingProperties(props), props);
    events.push({ ...props });
  };
  return { tracker, events };
}

it('classifies inspection results for every builtin and custom agent without leaking probe data', async () => {
  const { tracker, events } = recorder();
  for (const id of [...BUILTIN_LOCAL_AGENTS.map(agent => agent.id), 'private-custom']) {
    for (const [fields, reason, category] of [
      [{ installed: false, auth: 'missing' }, 'not_detected', 'not_found'],
      [{ auth: 'missing', probeState: 'auth_required' }, 'auth_missing', 'auth'],
      [{ discoveryError: '/private/cli', probeState: 'failed' }, 'discovery_failed', 'runtime'],
      [{ probeState: 'failed' }, 'discovery_failed', 'runtime'],
      [{ auth: 'missing' }, 'auth_missing', 'auth'],
      [{ probeState: 'auth_required' }, 'auth_missing', 'auth'],
      [{ discoveryError: 'private' }, 'discovery_failed', 'runtime'],
      [{ auth: 'ready' }, undefined, undefined],
      [{ auth: 'unknown' }, undefined, undefined],
    ] as const) {
      const agent = { id, bin: '/private/bin', ...fields, installed: 'installed' in fields ? fields.installed : true };
      assert.equal(await observeConnection(tracker, undefined, 'inspect', async () => agent, inspectionResult), agent);
      assert.equal(events.length, 1);
      const event = events.pop()!;
      assert.equal(event.connection_reason, reason);
      assert.equal(event.error_category, category);
      assert.equal(event.outcome, reason ? 'failure' : 'success');
      assert.deepEqual(Object.keys(event).sort(), reason
        ? ['action', 'connection_reason', 'duration_ms', 'error_category', 'outcome']
        : ['action', 'duration_ms', 'outcome']);
    }
  }
});

it('classifies automatic connection batches and skips empty scans', async () => {
  const { tracker, events } = recorder();
  for (const [connectedHosts, failedHosts] of [[[], []], [['private'], []], [[], ['private']], [['other'], ['private']]]) {
    await observeConnection(tracker, undefined, 'auto_connect', async () => ({ connectedHosts, failedHosts }), autoConnectResult);
  }
  assert.deepEqual(events.map(e => [e.outcome, e.connection_reason, e.error_category]), [
    ['success', undefined, undefined], ['failure', 'host_failed', 'runtime'], ['failure', 'partial_failure', 'runtime'],
  ]);
  assert.doesNotMatch(JSON.stringify(events), /private|other/);
});

it('keeps cancellation local to a waiter, honors DNT and rethrows exceptions', async () => {
  const { tracker, events } = recorder();
  const controller = new AbortController();
  const shared = Promise.resolve({ installed: true });
  const pending = [new Request('http://localhost', { signal: controller.signal }), undefined,
    new Request('http://localhost', { headers: { DNT: '1' } })].map(request =>
    observeConnection(tracker, request, 'inspect', () => shared, inspectionResult));
  controller.abort();
  assert.ok((await Promise.all(pending)).every(value => value.installed));
  assert.deepEqual(events.map(e => [e.outcome, e.connection_reason]), [['failure', 'cancelled'], ['success', undefined]]);
  for (const action of ['inspect', 'auto_connect'] as const) {
    const error = new Error('/private/bin');
    await assert.rejects(observeConnection(tracker, undefined, action, async () => { throw error; }, () => true), error);
    assert.equal(events.at(-1)?.connection_reason, 'exception');
  }
  assert.equal(events.length, 4);
  await observeConnection(tracker, new Request('http://localhost', { headers: { 'Sec-GPC': '1' } }),
    'inspect', async () => ({ installed: false }), inspectionResult);
  assert.equal(events.length, 4);
  assert.doesNotMatch(JSON.stringify(events), /private/);
});
