import assert from 'node:assert/strict';
import { OpenTvTracker } from '../../server/tracking.ts';
import { AgentTurnError } from '../../server/agents/turn-error.ts';

export function assertDshTracking() {
  const tracker: OpenTvTracker = Object.create(OpenTvTracker.prototype);
  const captured: Record<string, unknown>[] = [];
  tracker.capture = (event, properties) => {
    assert.equal(event, 'turn_finished');
    captured.push(properties ?? {});
  };
  for (const [stage, reasons] of Object.entries({
    discovery: ['cli_unavailable'], config: ['missing_provider', 'config_error'], launch: ['launch_error'],
    exit: ['missing_credential', 'terminal_error', 'reported_error', 'nonzero_exit', 'empty_output', 'timeout'],
  })) {
    for (const reason of reasons) {
      tracker.trackTurnFinished({ agentId: 'dsh', outcome: 'failure', durationMs: 1,
        error: new AgentTurnError('dsh_' + reason, 'PRIVATE') });
      assert.partialDeepStrictEqual(captured.at(-1), { dsh_stage: stage, dsh_reason: reason, error_category: 'runtime' });
    }
  }
  for (const [agentId, outcome, error] of [
    ['dsh', 'failure', new AgentTurnError('dsh_PRIVATE', 'PRIVATE')],
    ['dsh', 'failure', { code: 'dsh_launch_error' }],
    ['dsh', 'success', new AgentTurnError('dsh_terminal_error', 'PRIVATE')],
    ['dsh', 'cancelled', new AgentTurnError('dsh_timeout', 'PRIVATE')],
    ['hermes', 'failure', new AgentTurnError('dsh_launch_error', 'PRIVATE')],
  ] as const) {
    tracker.trackTurnFinished({ agentId, outcome, durationMs: 1, error });
    assert.equal(captured.at(-1)?.dsh_stage, undefined);
    assert.equal(captured.at(-1)?.dsh_reason, undefined);
  }
  assert.doesNotMatch(JSON.stringify(captured), /PRIVATE/);
}
