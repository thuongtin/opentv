import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseArgv, classifyToolErrorExitCode, CLI_EXIT } from '../cli/args.ts';
import { dispatchCommand, type CommandRuntime } from '../cli/commands.ts';
import { VelaLoginProgress } from '../server/providers/vela-login.ts';
import { safeLoginDiagnostics, type LoginDiagnostics } from '../shared/account-login.ts';

function login(response: Record<string, unknown>, status = {}) {
  return dispatchCommand(parseArgv(['login', '--no-open', ...(response.authUrl ? ['--wait'] : [])]), {
    cwd: process.cwd(), env: { CI: '1' }, writeStderr: async () => {},
    client: { mode: 'http', callTool: async (name: string) => name === 'opentv_account_login' ? response : status },
  } as unknown as CommandRuntime);
}

test('CLI rejects missing links and preserves already signed-in responses', async () => {
  await assert.rejects(login({ pending: true }), { code: 'LOGIN_URL_MISSING' });
  assert.deepEqual(await login({ signedIn: true }), { signedIn: true, waited: false });
});

test('CLI distinguishes terminal timeout and poll failure from cancellation', async () => {
  await Promise.all(['timeout', 'network_error', 'cancelled'].map(async (loginError, i) => {
    await assert.rejects(login({ pending: true, authUrl: 'https://open-design.ai/mock' }, { pending: false, loginError }),
      { code: ['LOGIN_TIMEOUT', 'LOGIN_FAILED', 'LOGIN_CANCELLED'][i] });
  }));
});

test('network observations stay bounded and browser launch is independent of confirmation', () => {
  for (const [message, expected] of [
    ['no such host', 'dns'], ['connection refused', 'refused'], ['network is unreachable', 'unreachable'],
    ['context deadline exceeded', 'timeout'], ['x509: unknown authority', 'tls'], ['connection reset', 'reset'],
    ['private-text', undefined],
  ]) {
    const progress = new VelaLoginProgress();
    progress.read('start device authorization: /private/path ' + message, 'id');
    const fields = safeLoginDiagnostics(progress.diagnostics('connector', false, progress.exitError(1, null)));
    assert.equal(fields.auth_network_phase, 'create');
    assert.equal(fields.auth_network_reason, expected);
    assert.doesNotMatch(JSON.stringify(fields), /private/);
  }
  const progress = new VelaLoginProgress();
  const frame = (id: string, result: string) => 'OPEN_DESIGN_AMR_AUTH_STAGE\t' + JSON.stringify({
    schema_version: 1, auth_attempt_id: id, stage: 'browser_open_result', result, extra: 'private',
  });
  progress.read(frame('other', 'success'), 'id');
  assert.equal(progress.diagnostics('local', false).auth_browser_result, 'unknown');
  progress.read(frame('id', 'success'), 'id');
  progress.read('device authorization timed out', 'id');
  assert.equal(progress.exitError(1, null), 'timeout');
  assert.equal(progress.diagnostics('connector', true).auth_browser_result, 'success');
  const fallback = new VelaLoginProgress();
  fallback.read('could not open browser automatically', 'id');
  assert.equal(fallback.failure, undefined);
  assert.equal(fallback.diagnostics('local', true).auth_browser_result, 'failed');
  assert.deepEqual(safeLoginDiagnostics({
    auth_stop_source: 'private', auth_network_phase: 'private', auth_network_reason: 'private',
    auth_browser_result: 'private', auth_url_ready: 'private', extra: 'private',
  } as unknown as LoginDiagnostics), {});
});

test('MCP pre-link errors retain the CLI auth exit code without returning connector diagnostics', async () => {
  const { accountResult } = await import('../server/mcp/account.ts');
  for (const loginError of ['cancelled', 'network_error', 'timeout', 'invalid_authorization_url']) {
    const deps = {
      locale: 'en',
      providers: {
        startAccountLogin: async () => ({ signedIn: false, connectorInstalled: true, loginError, error: 'private' }),
        listProviderDiagnostics: async () => [],
      },
    } as unknown as Parameters<typeof accountResult>[0];
    await assert.rejects(accountResult(deps, true), (error: Error) => {
      assert.doesNotMatch(error.message, /private/);
      assert.equal(classifyToolErrorExitCode(error.message), CLI_EXIT.AUTH);
      return true;
    });
  }
});
