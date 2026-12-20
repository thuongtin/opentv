import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { clearOpenDesignCaches, fetchOpenDesignJson, getAccountStatus, getRechargeCredentials } from '../server/providers/opendesign.ts';
import { rechargeRoutes } from '../server/recharge.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';

test('recharge binds the active control key to the exact signed-in workspace scope', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'opentv-recharge-'));
  manageOpenDesignFixture(t, home).setEnvironment({
    HOME: home, USERPROFILE: home, AMR_HOME: home, LOCALAPPDATA: home, XDG_DATA_HOME: home,
    OPENTV_VELA_BIN: path.join(home, 'no-vela'), OPENTV_TELEMETRY: '0',
  });
  clearOpenDesignCaches();
  t.mock.method(globalThis, 'fetch', async () => Response.json({}, { status: 503 }));
  const apiUrl = 'http://127.0.0.1:9999';
  const profile = { apiUrl: apiUrl + '/', controlKey: 'control', runtimeKey: 'runtime', user: { id: 'one' } };
  const save = (prod: object) => writeFile(path.join(home, 'config.json'), JSON.stringify({ profiles: { prod } }));
  await save(profile);
  await assert.rejects(getRechargeCredentials('unknown'), { status: 401 });
  const first = await getAccountStatus(true, { workspaceId: 'team' });
  assert.ok(first.accountScope);
  assert.equal(first.workspaceId, 'team');
  assert.deepEqual(await getRechargeCredentials(first.accountScope), { apiUrl, token: 'control', userId: 'one' });
  for (const invalid of ['', '   ', 'stale', ' ' + first.accountScope]) {
    await assert.rejects(getRechargeCredentials(invalid), { status: 409 });
  }

  const next = await getAccountStatus(true, { workspaceId: 'personal' });
  assert.ok(next.accountScope);
  await assert.rejects(getRechargeCredentials(first.accountScope), { status: 409 });
  for (const change of [{ controlKey: 'rotated' }, { apiUrl: apiUrl + '/different' }, { user: { id: 'two' } }]) {
    await save({ ...profile, ...change });
    await assert.rejects(getRechargeCredentials(next.accountScope), { status: 409 });
  }
  for (const change of [{ controlKey: ' ' }, { pendingLogin: true }]) {
    await save({ ...profile, ...change });
    await assert.rejects(getRechargeCredentials(next.accountScope), { status: 401 });
  }
});

test('fetchOpenDesignJson keeps data undefined on non-2xx responses and exposes errorData separately', async (t) => {
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({ id: 'err_req_1', email: 'wrong@example.com', error: 'offer_changed', actualBonusCents: 0 }, { status: 409 }),
  );
  const res = await fetchOpenDesignJson('https://amr-api.open-design.ai/api/v1/me', 'mock-token');
  assert.equal(res.ok, false);
  assert.equal(res.status, 409);
  assert.equal(res.data, undefined);
  assert.deepEqual((res as { errorData?: unknown }).errorData, {
    id: 'err_req_1',
    email: 'wrong@example.com',
    error: 'offer_changed',
    actualBonusCents: 0,
  });
});

test('resolves missing legacy userId via /api/v1/me even without vela binary and preserves accountScope during recharge hydration', async (t) => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'opentv-legacy-uid-'));
  const prevCwd = process.cwd();
  process.chdir(home);
  t.after(() => process.chdir(prevCwd));
  manageOpenDesignFixture(t, home).setEnvironment({
    HOME: home, USERPROFILE: home, AMR_HOME: home, LOCALAPPDATA: home, XDG_DATA_HOME: home,
    PATH: '/usr/bin:/bin', OPENTV_VELA_BIN: path.join(home, 'no-vela'), OPENTV_TELEMETRY: '0',
  });
  clearOpenDesignCaches();
  await writeFile(
    path.join(home, 'config.json'),
    JSON.stringify({ profiles: { prod: { controlKey: 'legacy-key', user: { email: 'legacy@example.com' } } } }),
  );
  let meTransientError = true;
  let meResponse: { id?: string; email?: string } = { id: 'me-uid-99', email: 'legacy@example.com' };
  const workspace = {
    workspaceId: 'ws-legacy', activeWorkspaceId: 'ws-legacy', workspaceName: 'Legacy Studio',
    lifecycleState: 'active', permissions: { canManageBilling: true }, workspaceMemberId: 'member-1',
    role: 'owner', workspaceType: 'personal', isDefault: true,
  };
  let meCalls = 0;
  let capturedExpectedUser: string | null = null;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.pathname === '/api/v1/me') {
      meCalls += 1;
      if (meTransientError) return new Response(null, { status: 500 });
      return Response.json(meResponse);
    }
    if (url.pathname === '/api/v1/workspaces') return Response.json({ items: [workspace] });
    if (url.pathname.endsWith('/current')) return Response.json(workspace);
    if (url.pathname.endsWith('/billing/snapshot')) {
      return Response.json({
        ...workspace,
        wallet: { balanceUsd: '10' }, apiWallet: { enabled: true, balanceUsd: '10' },
        plan: { tier: 'free' }, permissions: { canRecharge: true },
      });
    }
    if (url.pathname.endsWith('/desktop-recharges') && req.method === 'POST') {
      capturedExpectedUser = req.headers.get('X-Expected-App-User-Id');
      return Response.json({
        operation: { operationId: '11111111-2222-4333-8444-555555555577' },
        checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_hydrated',
      });
    }
    return new Response(null, { status: 404 });
  });

  // Initial status sees transient /api/v1/me outage: signedIn without userId, gets initialScope.
  const initialStatus = await getAccountStatus(true);
  assert.equal(initialStatus.connectorInstalled, false);
  assert.equal(initialStatus.signedIn, true);
  assert.equal(initialStatus.userId, undefined);
  assert.ok(initialStatus.accountScope);

  // Subsequent recharge hydrates userId via /api/v1/me without rotating accountScope into 409 account_changed.
  meTransientError = false;
  const routes = rechargeRoutes(
    refresh => getAccountStatus(refresh),
    getRechargeCredentials,
    async () => 'direct',
  );
  const res = await routes.request('/recharge', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-OpenTV-Account-Scope': initialStatus.accountScope,
    },
    body: JSON.stringify({ workspaceId: 'ws-legacy', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(res.status, 200);
  assert.equal(capturedExpectedUser, 'me-uid-99');
  assert.equal(meCalls, 2);
  const hydratedStatus = await getAccountStatus(false);
  assert.equal(hydratedStatus.userId, 'me-uid-99');
  assert.equal(hydratedStatus.accountScope, initialStatus.accountScope);
  const creds = await getRechargeCredentials(initialStatus.accountScope);
  assert.equal(creds.userId, 'me-uid-99');

  // Mismatched email between local profile and /api/v1/me must fail closed.
  meResponse = { id: 'other-uid', email: 'other@example.com' };
  await assert.rejects(getAccountStatus(true), /account changed/i);
});
