import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { deriveDesktopOperationId, rechargeRoutes } from '../server/recharge.ts';
import { OPENDESIGN_API_URL } from '../server/providers/opendesign.ts';
import { MAX_CUSTOM_RECHARGE_USD } from '../shared/prism-pricing.ts';

const OP_ID_1 = '11111111-2222-4333-8444-555555555551';
const CLIENT_OP_1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1';
const CLIENT_OP_2 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2';
const CLIENT_OP_3 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3';

test('QA #7839355041 #1: disk pendingStore overrides stale frontend previousOperationId across $20 -> $40(dropped) -> $100', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-qa-disk-cancel-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pendingStorePath = path.join(dir, 'pending-recharge.json');

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'free' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '10.0000' },
  };

  const orders = new Map<string, { amountUsd: string; status: 'open' | 'cancelled' }>();
  const cancelledTargets: string[] = [];

  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    const req = new Request(url, init);
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/current')) return Response.json(current);
    if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
    const cancelMatch = pathname.match(/\/billing\/desktop-recharges\/([^/]+)\/cancel$/);
    if (cancelMatch && req.method === 'POST') {
      const targetId = decodeURIComponent(cancelMatch[1]);
      cancelledTargets.push(targetId);
      const existing = orders.get(targetId);
      if (existing) existing.status = 'cancelled';
      return Response.json({ status: 'cancelled' });
    }
    if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
      const body = await req.json() as { amountUsd: string; clientOperationId: string };
      const opId = deriveDesktopOperationId('A', body.clientOperationId);
      if (!orders.has(opId)) orders.set(opId, { amountUsd: body.amountUsd, status: 'open' });
      return Response.json({
        operation: { operationId: opId },
        checkoutUrl: `https://checkout.stripe.com/c/pay/cs_${body.amountUsd}`,
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const app = rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath },
  );
  const headers = { 'X-OpenTV-Account-Scope': 'scope', 'Content-Type': 'application/json' };

  // 1) $20 -> op1 created & returned to frontend.
  const r1 = await app.request('/recharge', {
    method: 'POST',
    headers,
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
  });
  assert.equal(r1.status, 200);
  const op1 = ((await r1.json()) as { operationId: string }).operationId;

  // 2) $40 -> sidecar cancels op1 and persists op2; simulate response lost before reaching frontend.
  const r2 = await app.request('/recharge', {
    method: 'POST',
    headers,
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 40, previousOperationId: op1, clientOperationId: CLIENT_OP_2 }),
  });
  assert.equal(r2.status, 200);
  const op2 = ((await r2.json()) as { operationId: string }).operationId;

  // 3) Frontend still thinks op1 is active and sends stale previousOperationId=op1 for $100 -> sidecar MUST cancel op2!
  const r3 = await app.request('/recharge', {
    method: 'POST',
    headers,
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 100, previousOperationId: op1, clientOperationId: CLIENT_OP_3 }),
  });
  assert.equal(r3.status, 200);
  const op3 = ((await r3.json()) as { operationId: string }).operationId;

  assert.deepEqual(cancelledTargets, [op1, op2]);
  const openOrders = [...orders.entries()].filter(([, v]) => v.status === 'open').map(([id]) => id);
  assert.deepEqual(openOrders, [op3]);
});

test('QA #7839697444: WAL pre-write with deterministic UUIDv5 prevents orphan/duplicate orders when AMR response drops mid-flight', async t => {
  // Verify deterministic RFC 4122 v5 UUID derivation and case-insensitivity of clientOperationId.
  const derivedLower = deriveDesktopOperationId('ws-demo', CLIENT_OP_1.toLowerCase());
  const derivedUpper = deriveDesktopOperationId('ws-demo', CLIENT_OP_1.toUpperCase());
  assert.equal(derivedLower, derivedUpper);
  assert.match(derivedLower, /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'free' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '10.0000' },
  };
  const headers = { 'X-OpenTV-Account-Scope': 'scope', 'Content-Type': 'application/json' };
  const makeApp = (pendingStorePath: string) => rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath },
  );

  // Path A: $20 created on AMR then network drops before sidecar receives response -> restart + fresh clientOp for $20 reuses original clientOp1 -> only 1 open $20.
  {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-qa-wal-path-a-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const pendingStorePath = path.join(dir, 'pending-recharge.json');

    const amrOrders = new Map<string, { amountUsd: string; clientOperationId: string; status: 'open' | 'cancelled' }>();
    const receivedClientOps: string[] = [];
    let dropNextCreateResponse = true;

    const mockFetch = t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
      const req = new Request(url, init);
      const pathname = new URL(url).pathname;
      if (pathname.endsWith('/current')) return Response.json(current);
      if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
      if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
        const body = await req.json() as { amountUsd: string; clientOperationId: string };
        receivedClientOps.push(body.clientOperationId);
        const opId = deriveDesktopOperationId('A', body.clientOperationId);
        if (!amrOrders.has(opId)) {
          amrOrders.set(opId, { amountUsd: body.amountUsd, clientOperationId: body.clientOperationId, status: 'open' });
        }
        if (dropNextCreateResponse) {
          dropNextCreateResponse = false;
          throw new TypeError('socket hang up after upstream commit');
        }
        return Response.json({
          operation: { operationId: opId },
          checkoutUrl: `https://checkout.stripe.com/c/pay/cs_wal_a_${body.amountUsd}`,
        });
      }
      throw new Error('Unexpected fetch: ' + url);
    });

    const app1 = makeApp(pendingStorePath);
    const dropped = await app1.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
    });
    assert.equal(dropped.status, 502);

    // WAL remains on disk after network error.
    const wal = JSON.parse(await readFile(pendingStorePath, 'utf8')) as { entries: Array<{ operationId: string; clientOperationId?: string; amountUsd?: number }> };
    assert.equal(wal.entries[0]?.operationId, deriveDesktopOperationId('A', CLIENT_OP_1));
    assert.equal(wal.entries[0]?.clientOperationId, CLIENT_OP_1);
    assert.equal(wal.entries[0]?.amountUsd, 20);

    // Restart with a fresh sidecar & fresh frontend clientOperationId for the same $20 -> reuses CLIENT_OP_1!
    const app2 = makeApp(pendingStorePath);
    const recovered = await app2.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_2 }),
    });
    assert.equal(recovered.status, 200);
    const recoveredBody = await recovered.json() as { operationId: string };
    assert.equal(recoveredBody.operationId, deriveDesktopOperationId('A', CLIENT_OP_1));
    assert.deepEqual(receivedClientOps, [CLIENT_OP_1, CLIENT_OP_1]);
    assert.equal(amrOrders.size, 1);
    mockFetch.mock.restore();
  }

  // Path B: $20 drops mid-flight -> switching to $40 (both same-session and post-restart) cancels derived UUIDv5 $20 first, leaving only $40 open.
  for (const restartBetween of [false, true]) {
    const dir = await mkdtemp(path.join(os.tmpdir(), `opentv-qa-wal-path-b-${restartBetween}-`));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const pendingStorePath = path.join(dir, 'pending-recharge.json');

    const amrOrders = new Map<string, { amountUsd: string; status: 'open' | 'cancelled' }>();
    const cancelledTargets: string[] = [];
    let dropFirst = true;

    const mockFetch = t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
      const req = new Request(url, init);
      const pathname = new URL(url).pathname;
      if (pathname.endsWith('/current')) return Response.json(current);
      if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
      const cancelMatch = pathname.match(/\/billing\/desktop-recharges\/([^/]+)\/cancel$/);
      if (cancelMatch && req.method === 'POST') {
        const targetId = decodeURIComponent(cancelMatch[1]);
        cancelledTargets.push(targetId);
        const existing = amrOrders.get(targetId);
        if (existing) existing.status = 'cancelled';
        return Response.json({ status: 'cancelled' });
      }
      if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
        const body = await req.json() as { amountUsd: string; clientOperationId: string };
        const opId = deriveDesktopOperationId('A', body.clientOperationId);
        if (!amrOrders.has(opId)) amrOrders.set(opId, { amountUsd: body.amountUsd, status: 'open' });
        if (dropFirst) {
          dropFirst = false;
          throw new TypeError('connection reset after upstream commit');
        }
        return Response.json({
          operation: { operationId: opId },
          checkoutUrl: `https://checkout.stripe.com/c/pay/cs_wal_b_${body.amountUsd}`,
        });
      }
      throw new Error('Unexpected fetch: ' + url);
    });

    const app1 = makeApp(pendingStorePath);
    const dropped = await app1.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
    });
    assert.equal(dropped.status, 502);

    const nextApp = restartBetween ? makeApp(pendingStorePath) : app1;
    const switched = await nextApp.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: 40, clientOperationId: CLIENT_OP_2 }),
    });
    assert.equal(switched.status, 200);
    const op20 = deriveDesktopOperationId('A', CLIENT_OP_1);
    const op40 = deriveDesktopOperationId('A', CLIENT_OP_2);
    assert.deepEqual(cancelledTargets, [op20]);
    const openOrders = [...amrOrders.entries()].filter(([, v]) => v.status === 'open');
    assert.deepEqual(openOrders, [[op40, { amountUsd: '40', status: 'open' }]]);
    mockFetch.mock.restore();
  }

  // Deterministic rejections (409 offer_changed, 400, 503 desktop_recharge_disabled) clean up pre-written WAL.
  {
    const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-qa-wal-cleanup-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const pendingStorePath = path.join(dir, 'pending-recharge.json');

    let rejectCase: { status: number; body: Record<string, unknown> } = {
      status: 409,
      body: { error: 'offer_changed', actualBonusCents: 500 },
    };
    const mockFetch = t.mock.method(globalThis, 'fetch', async (url: string) => {
      const pathname = new URL(url).pathname;
      if (pathname.endsWith('/current')) return Response.json(current);
      if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
      if (pathname.endsWith('/billing/desktop-recharges')) {
        return Response.json(rejectCase.body, { status: rejectCase.status });
      }
      throw new Error('Unexpected fetch: ' + url);
    });
    const app = makeApp(pendingStorePath);
    for (const c of [
      { status: 409, body: { error: 'offer_changed', actualBonusCents: 500 } },
      { status: 400, body: { error: 'invalid_selection' } },
      { status: 503, body: { error: 'desktop_recharge_disabled' } },
    ]) {
      rejectCase = c;
      const res = await app.request('/recharge', {
        method: 'POST',
        headers,
        body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
      });
      assert.equal(res.status, c.status);
      await assert.rejects(() => readFile(pendingStorePath, 'utf8'));
    }

    // Rejects amounts above MAX_CUSTOM_RECHARGE_USD cleanly with 400.
    const tooLarge = await app.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: MAX_CUSTOM_RECHARGE_USD + 1, clientOperationId: CLIENT_OP_1 }),
    });
    assert.equal(tooLarge.status, 400);
    mockFetch.mock.restore();
  }
});

test('QA #7839697784: GET /balance returns pendingOperation / settledCreditOperationId and ?reconcile=1 bypasses 30s throttle', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-qa-reconcile-bypass-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pendingStorePath = path.join(dir, 'pending-recharge.json');

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'pro' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '0.0000' },
  };
  let statusQueries = 0;
  let paid = false;
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/current')) return Response.json(current);
    if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
    if (pathname.endsWith(`/billing/desktop-recharges/${OP_ID_1}`)) {
      statusQueries += 1;
      if (paid) {
        snapshot.apiWallet.balanceUsd = '20.0000';
        return Response.json({
          operation: { operationId: OP_ID_1, paymentStatus: 'paid', entitlementStatus: 'applied' },
        });
      }
      return Response.json({
        operation: { operationId: OP_ID_1, paymentStatus: 'awaiting_payment', entitlementStatus: 'pending' },
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  await writeFile(pendingStorePath, JSON.stringify({
    entries: [{
      workspaceId: 'A',
      operationId: OP_ID_1,
      clientOperationId: CLIENT_OP_1,
      amountUsd: 20,
      expectedBonusCents: 0,
      updatedAt: Date.now(),
    }],
  }));

  const app = rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath, reconcileThrottleMs: 30_000 },
  );
  const headers = { 'X-OpenTV-Account-Scope': 'scope' };

  // 1) Initial /balance checks AMR once and returns pendingOperation with observed paymentStatus.
  const b1 = await app.request('/balance', { headers });
  assert.equal(b1.status, 200);
  const body1 = await b1.json() as { balanceCents: number; pendingOperation?: Record<string, unknown> };
  assert.equal(body1.balanceCents, 0);
  assert.equal(statusQueries, 1);
  assert.deepEqual(body1.pendingOperation, {
    operationId: OP_ID_1,
    clientOperationId: CLIENT_OP_1,
    amountUsd: 20,
    expectedBonusCents: 0,
    paymentStatus: 'awaiting_payment',
    entitlementStatus: 'pending',
  });

  // 2) Ordinary /balance within 30s throttle skips AMR but still surfaces pendingOperation (without paymentStatus).
  paid = true;
  const b2 = await app.request('/balance', { headers });
  assert.equal(b2.status, 200);
  const body2 = await b2.json() as { balanceCents: number; pendingOperation?: Record<string, unknown> };
  assert.equal(statusQueries, 1);
  assert.equal(body2.balanceCents, 0);
  assert.deepEqual(body2.pendingOperation, {
    operationId: OP_ID_1,
    clientOperationId: CLIENT_OP_1,
    amountUsd: 20,
    expectedBonusCents: 0,
  });

  // 3) Explicit /balance?reconcile=1 bypasses 30s throttle immediately, settles order, returns settledCreditOperationId + $20.00!
  const b3 = await app.request('/balance?reconcile=1', { headers });
  assert.equal(b3.status, 200);
  const body3 = await b3.json() as {
    balanceCents: number;
    settledCreditOperationId?: string;
    pendingOperation?: unknown;
  };
  assert.equal(statusQueries, 2);
  assert.equal(body3.balanceCents, 2000);
  assert.equal(body3.settledCreditOperationId, OP_ID_1);
  assert.equal(body3.pendingOperation, undefined);
  await assert.rejects(() => readFile(pendingStorePath, 'utf8'));
});

test('review P2 #1: replaying an already-persisted order that receives 429/401/503 preserves the disk record so switching amounts still cancels it', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-review-p2-1-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pendingStorePath = path.join(dir, 'pending-recharge.json');

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'free' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '10.0000' },
  };

  let createBehavior: 'ok' | 429 | 401 | 'disabled' = 'ok';
  const cancelledTargets: string[] = [];

  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    const req = new Request(url, init);
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/current')) return Response.json(current);
    if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
    const cancelMatch = pathname.match(/\/billing\/desktop-recharges\/([^/]+)\/cancel$/);
    if (cancelMatch && req.method === 'POST') {
      cancelledTargets.push(decodeURIComponent(cancelMatch[1]));
      return Response.json({ status: 'cancelled' });
    }
    if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
      const body = await req.json() as { amountUsd: string; clientOperationId: string };
      if (createBehavior === 429) return Response.json({ error: 'rate_limited' }, { status: 429 });
      if (createBehavior === 401) return Response.json({ error: 'unauthorized' }, { status: 401 });
      if (createBehavior === 'disabled') return Response.json({ error: 'desktop_recharge_disabled' }, { status: 503 });
      const opId = deriveDesktopOperationId('A', body.clientOperationId);
      return Response.json({
        operation: { operationId: opId },
        checkoutUrl: `https://checkout.stripe.com/c/pay/cs_p2_1_${body.amountUsd}`,
      });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const app = rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath },
  );
  const headers = { 'X-OpenTV-Account-Scope': 'scope', 'Content-Type': 'application/json' };

  const created = await app.request('/recharge', {
    method: 'POST',
    headers,
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
  });
  assert.equal(created.status, 200);
  const op20 = deriveDesktopOperationId('A', CLIENT_OP_1);

  for (const failure of [429, 401, 'disabled'] as const) {
    createBehavior = failure;
    const replay = await app.request('/recharge', {
      method: 'POST',
      headers,
      body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
    });
    assert.equal(replay.status, failure === 'disabled' ? 503 : failure);
    const persisted = JSON.parse(await readFile(pendingStorePath, 'utf8')) as { entries: Array<{ operationId: string }> };
    assert.equal(persisted.entries[0]?.operationId, op20, `Persisted op20 must survive replay failure ${String(failure)}`);
  }

  createBehavior = 'ok';
  const switched = await app.request('/recharge', {
    method: 'POST',
    headers,
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 40, clientOperationId: CLIENT_OP_2 }),
  });
  assert.equal(switched.status, 200);
  assert.deepEqual(cancelledTargets, [op20]);
});

test('review P2 #2: concurrent GET /balance (and ?reconcile=1) during in-flight POST /recharge must not delete the pre-written WAL on upstream 404', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-review-p2-2-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pendingStorePath = path.join(dir, 'pending-recharge.json');

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'free' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '10.0000' },
  };

  const createStarted = Promise.withResolvers<void>();
  const releaseCreate = Promise.withResolvers<void>();
  let upstreamStatusPolls = 0;

  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    const req = new Request(url, init);
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/current')) return Response.json(current);
    if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
    if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
      createStarted.resolve();
      await releaseCreate.promise;
      throw new TypeError('socket hang up after upstream commit');
    }
    if (pathname.includes('/billing/desktop-recharges/') && req.method === 'GET') {
      upstreamStatusPolls += 1;
      return Response.json({ error: 'not_found' }, { status: 404 });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const app = rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath },
  );

  const createPromise = app.request('/recharge', {
    method: 'POST',
    headers: { 'X-OpenTV-Account-Scope': 'scope', 'Content-Type': 'application/json' },
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
  });
  await createStarted.promise;

  // Both ordinary /balance and forced /balance?reconcile=1 run while POST /desktop-recharges is still in flight.
  const bal1 = await app.request('/balance', { headers: { 'X-OpenTV-Account-Scope': 'scope' } });
  const bal2 = await app.request('/balance?reconcile=1', { headers: { 'X-OpenTV-Account-Scope': 'scope' } });
  assert.equal(bal1.status, 200);
  assert.equal(bal2.status, 200);
  assert.equal(upstreamStatusPolls, 0);

  releaseCreate.resolve();
  const createRes = await createPromise;
  assert.equal(createRes.status, 502);

  // Pre-written WAL MUST still exist on disk after the concurrent /balance calls and network drop!
  const persisted = JSON.parse(await readFile(pendingStorePath, 'utf8')) as { entries: Array<{ operationId: string }> };
  assert.equal(persisted.entries[0]?.operationId, deriveDesktopOperationId('A', CLIENT_OP_1));
});

test('review P2 #2b: concurrent GET /balance during rotated retry after terminal_unpaid stays protected by inFlightCreates', async t => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-review-p2-2b-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const pendingStorePath = path.join(dir, 'pending-recharge.json');

  const current = {
    workspaceId: 'A', activeWorkspaceId: 'A', workspaceMemberId: 'member', workspaceName: 'Team A',
    role: 'owner', lifecycleState: 'active', permissions: { canManageBilling: true },
  };
  const snapshot = {
    ...current,
    plan: { tier: 'free' },
    permissions: { canRecharge: true },
    apiWallet: { enabled: true, balanceUsd: '10.0000' },
  };

  let createCalls = 0;
  let rotatedClientOp = '';
  const rotatedStarted = Promise.withResolvers<void>();
  const releaseRotated = Promise.withResolvers<void>();
  let upstreamStatusPolls = 0;

  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    const req = new Request(url, init);
    const pathname = new URL(url).pathname;
    if (pathname.endsWith('/current')) return Response.json(current);
    if (pathname.endsWith('/billing/snapshot')) return Response.json(snapshot);
    if (pathname.endsWith('/cancel') && req.method === 'POST') return Response.json({ status: 'already_expired' });
    if (pathname.endsWith('/billing/desktop-recharges') && req.method === 'POST') {
      const body = await req.json() as { clientOperationId: string };
      createCalls += 1;
      if (createCalls === 1) {
        return Response.json(
          { error: 'billing_unavailable', operation: { operationId: OP_ID_1, paymentStatus: 'failed', entitlementStatus: 'not_started' } },
          { status: 503 },
        );
      }
      rotatedClientOp = body.clientOperationId;
      rotatedStarted.resolve();
      await releaseRotated.promise;
      throw new TypeError('socket hang up on rotated retry');
    }
    if (pathname.includes('/billing/desktop-recharges/') && req.method === 'GET') {
      upstreamStatusPolls += 1;
      return Response.json({ error: 'not_found' }, { status: 404 });
    }
    throw new Error('Unexpected fetch: ' + url);
  });

  const app = rechargeRoutes(
    async () => ({ signedIn: true, accountScope: 'scope', workspaceId: 'A', userId: 'user-owner-1' }),
    async () => ({ apiUrl: OPENDESIGN_API_URL, token: 'mock-control', userId: 'user-owner-1' }),
    async () => 'direct',
    { pendingStorePath },
  );

  const reqPromise = app.request('/recharge', {
    method: 'POST',
    headers: { 'X-OpenTV-Account-Scope': 'scope', 'Content-Type': 'application/json' },
    body: JSON.stringify({ workspaceId: 'A', amountUsd: 20, clientOperationId: CLIENT_OP_1 }),
  });
  await rotatedStarted.promise;

  const bal = await app.request('/balance?reconcile=1', { headers: { 'X-OpenTV-Account-Scope': 'scope' } });
  assert.equal(bal.status, 200);
  assert.equal(upstreamStatusPolls, 0);

  releaseRotated.resolve();
  assert.equal((await reqPromise).status, 502);
  const persisted = JSON.parse(await readFile(pendingStorePath, 'utf8')) as { entries: Array<{ operationId: string }> };
  assert.equal(persisted.entries[0]?.operationId, deriveDesktopOperationId('A', rotatedClientOp));
});
