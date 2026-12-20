import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { startLogin, cancelPendingLogin, isLoginPending } from '../../server/providers/opendesign.ts';
import type { AccountStatus } from '../../shared/types.ts';

export const cases = [
  ['device_authorization_result', 'oauth_denied', 'cancelled', 'cancelled'],
  ['device_authorization_result', 'oauth_timeout', 'timeout', 'timeout'],
  ['device_auth_create_result', 'network_error', 'failure', 'network_error'],
  ['browser_open_result', 'browser_open_error', 'failure', 'browser_open_error'],
  ['credential_persist_result', 'credential_persist_error', 'failure', 'credential_persist_error'],
  ['token_exchange_result', 'invalid_state', 'failure', 'invalid_state'],
  ['private-stage', 'private-error', 'failure', 'runtime'],
  ['', 'Vela CLI binary package @powerformer/vela-cli-linux-x64 is not installed or is incomplete', 'failure', 'vela_binary_missing'],
  ['', 'device authorization was cancelled', 'cancelled', 'cancelled'],
  ['', 'device authorization expired', 'timeout', 'timeout'],
  ['', 'poll device authorization token: connection refused', 'failure', 'network_error'],
  ['', '', 'failure', 'credential_persist_error', 0],
  ['', '', 'failure', 'vela_binary_missing', 127],
  ['', '', 'cancelled', 'cancelled', 130],
] as const;

export async function checkJoiningLogin(home: string, bin: string, run: () => Promise<AccountStatus>) {
  // A second request overlaps a failed poll during its account refresh.
  await writeFile(bin, `#!/bin/sh
case "$1" in
  login)
    echo started >> "$AMR_HOME/starts"
    echo 'https://open-design.ai/mock'
    for i in $(seq 1 500); do [ -f "$AMR_HOME/finish" ] && break; sleep 0.01; done
    echo 'poll device authorization token: connection refused' >&2
    exit 1 ;;
  --version)
    if [ -f "$AMR_HOME/starts" ]; then
      touch "$AMR_HOME/finish"
      sleep 0.2
    fi ;;
  *) exit 1 ;;
esac
`);
  assert.ok((await run()).loginPending);
  assert.equal((await run()).loginError, 'network_error');
  assert.equal(await readFile(path.join(home, 'starts'), 'utf8'), 'started\n');
  await checkMissingUrl(bin);
}

async function checkMissingUrl(bin: string) {
  const script = (body: string) => writeFile(bin, '#!/bin/sh\n[ "$1" = login ] || exit 1\n' + body + '\nexec sleep 30\n', { mode: 0o700 });
  await script('echo private-output >&2');
  const records: unknown[] = [];
  const run = () => startLogin({ requireAuthUrl: true, onFinish: record => records.push(record.diagnostics) });
  const [first, second] = await Promise.all([run(), run()]);
  assert.equal(first.loginError, 'timeout');
  assert.deepEqual(first, second);
  assert.equal(isLoginPending(), false);
  assert.deepEqual(records, [{ auth_url_ready: false, auth_browser_result: 'unknown', auth_stop_source: 'url_deadline' }]);
  await script("echo 'https://open-design.ai/mock'");
  const retry = await run();
  assert.equal(retry.authUrl, 'https://open-design.ai/mock');
  assert.equal(retry.loginError, undefined);
  await cancelPendingLogin(retry.loginId);
  assert.equal(records.length, 2);
}
