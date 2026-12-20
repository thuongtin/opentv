import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DshTurn } from '../../server/agents/dsh-turn.ts';

function outcome(events: unknown[], code: number | null = 0, hasTool = false, stderr: string[] = []) {
  const turn = new DshTurn();
  let text = '';
  for (const event of events) {
    const parsed = turn.line(typeof event === 'string' ? event : JSON.stringify(event));
    if (parsed.kind === 'delta') text += parsed.text;
  }
  for (const chunk of stderr) turn.stderr(chunk);
  return turn.failure(code, Boolean(text.trim()), hasTool);
}

test('DSH requires explicit recovery after ordinary errors and never clears terminal failures', () => {
  const draft = { type: 'text', text: 'unfinished' };
  const error = { type: 'error', message: 'private' };
  const complete = { type: 'final', text: '', reason: { kind: 'completed' } };
  for (const end of [
    { type: 'status', phase: 'turn_end', reason: { kind: 'error' } },
    { event: 'turn.failed' }, { type: 'run.failed' }, { type: 'fatal' },
    { type: 'done', success: false }, { type: 'final', reason: null }, 'Fatal: private',
  ]) {
    assert.equal(outcome([draft, end, complete], 0, true), 'terminal_error');
  }
  assert.equal(outcome([draft, 'Error: private']), 'reported_error');
  assert.equal(outcome([draft, 'Error: private', complete]), undefined);
  assert.equal(outcome([error, draft]), 'reported_error');
  assert.equal(outcome([complete, error]), 'reported_error');
  assert.equal(outcome([error, complete]), undefined);
  assert.equal(outcome([error, complete], 1), 'nonzero_exit');
  assert.equal(outcome([complete], null), 'nonzero_exit');
});

test('DSH distinguishes blank headless completion, completed tools and unproductive streams', () => {
  for (const event of [
    { type: 'heartbeat' }, { type: 'tool.start' }, { type: 'tool.error', status: 'completed' },
    { type: 'tool_result', status: 'invalid' }, { type: 'tool_result', isError: true },
    { type: 'status', phase: 'turn_end' }, { type: 'thinking', text: 'private' },
  ]) assert.equal(outcome([event]), 'empty_output');
  assert.equal(outcome([]), 'empty_output');
  assert.equal(outcome(['']), undefined);
  assert.equal(outcome([], 0, true), undefined);
  assert.equal(outcome([{ type: 'tool.completed', name: 'tool' }]), undefined);
  assert.equal(outcome([{ type: 'done' }]), undefined);
});

test('DSH uses diagnostic codes without inferring login from free text', () => {
  assert.equal(outcome([], 1, false, ['dsh: MISSING_', 'CREDENTIAL: private']), 'missing_credential');
  assert.equal(outcome([{ type: 'error', code: 'MISSING_CREDENTIAL' }]), 'missing_credential');
  assert.equal(outcome([], 1, false, ['HTTP 401 MISSING_CREDENTIAL DEEPSEEK_API_KEY']), 'nonzero_exit');
  assert.equal(outcome(['answer'], 0, false, ['dsh: reasoning:\nprivate']), undefined);
});

test('DSH bare JSON errors require explicit recovery and never enter a successful answer', () => {
  const error = { error: { message: 'PRIVATE' } };
  assert.equal(outcome([error, { type: 'assistant.delta', delta: 'draft' }]), 'reported_error');
  assert.equal(outcome(['draft', error]), 'reported_error');
  const turn = new DshTurn();
  turn.line(JSON.stringify(error));
  turn.line('draft');
  turn.line('{"type":"turn.completed"}');
  assert.equal(turn.failure(0, true, false), undefined);
  assert.equal(turn.answer('draft'), 'draft');
  const sample = new DshTurn();
  for (const line of ['```json', JSON.stringify(error), '```']) assert.equal(sample.line(line).kind, 'delta');
  assert.equal(sample.failure(0, true, false), undefined);
});
