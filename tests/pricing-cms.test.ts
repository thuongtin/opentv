import assert from 'node:assert/strict';
import { mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { createServer } from '../server/index.ts';
import { getOpenTvPricingConfig, resetPricingCmsCache } from '../server/pricing-cms.ts';
import { resetGoPricingCache } from '../server/go-pricing.ts';
import {
  DEFAULT_REPEAT_TIERS,
  desktopPricingResourceSchema,
  parseSharedPricingCheckoutMode,
  parseSharedPricingRepeatTiers,
  PRISM_COROUTER_MODELS_RESOURCE_ID,
  PRISM_SHARED_PRICING_RESOURCE_ID,
} from '../shared/prism-pricing.ts';
import { repeatPercent } from '../web/src/components/billing/bonus.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';

test('Prism cannot lower the AMR checkout minimum or discard valid custom limits', () => {
  assert.equal(desktopPricingResourceSchema.parse({ minCustomUsd: 5 }).minCustomUsd, 10);
  assert.equal(desktopPricingResourceSchema.parse({ minCustomUsd: 15 }).minCustomUsd, 15);
});

function envelope(
  resourceId: string,
  environment: 'prod' | 'dev',
  locale: string,
  schemaVersion: number,
  version: string,
  content: unknown,
) {
  return {
    localeVersion: 'v1',
    resourceId,
    environment,
    channel: 'default',
    publicationId: '50765685-f48c-4b4a-8364-21ee34a86e7f',
    generation: 1,
    versionId: 'ver_a201c064c4eabb660583742cabc1b829',
    versionRevision: 1,
    version,
    schemaId: '072a3873-7275-46f5-8627-5d96de3b800a',
    schemaVersion,
    defaultLocale: 'en',
    locale,
    content,
  };
}

const sampleModels = [
  { slug: 'seedance-2-5', name: 'Seedance 2.5', type: 'video', provider: 'ByteDance', priceSummary: '$6.4/1M vid tok' },
  { slug: 'elevenlabs-v3', name: 'ElevenLabs V3', type: 'audio', provider: 'ElevenLabs', priceSummary: '$0.1 / 1K chars' },
  {
    slug: 'nano-banana-3',
    name: 'Nano Banana 3',
    type: 'image',
    provider: 'Google',
    priceSummary: '$0.04/img',
    imageGenRows: [{ key: '1K', label: '1K resolution (default)', rate: 0.04 }],
  },
  { slug: 'tripo-3-0', name: 'Tripo 3.0', type: '3d', provider: 'Tripo', priceSummary: '$0.3 / gen' },
  { slug: 'gpt-6-3-astra', name: 'GPT-6.3 Astra', type: 'llm', provider: 'OpenAI', input: 8, output: 40 },
];

test('merges shared pricing v6 campaign.topup.tiers, corouterModels micros, and optional desktop pricing resource', async (t) => {
  resetPricingCmsCache();
  resetGoPricingCache();

  const desktopResourceId = '11111111-2222-4333-8444-555555555555';
  const requestedOrigins: string[] = [];

  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    requestedOrigins.push(url.origin);
    if (url.pathname.includes(PRISM_SHARED_PRICING_RESOURCE_ID) && url.pathname.endsWith('/zh.json')) {
      return Response.json(
        envelope(PRISM_SHARED_PRICING_RESOURCE_ID, 'dev', 'zh', 7, '2.0.0-v6', {
          plans: [],
          models: [],
          faqs: [],
          campaign: {
            enabled: true,
            topup: {
              tiers: [
                { title: '重度', badge: '赠 22%', amountUsd: 1000, bonusPercent: 22 },
                { title: '轻量', badge: '赠 12%', amountUsd: 200, bonusPercent: 12 },
              ],
            },
          },
        }),
      );
    }
    if (url.pathname.includes(PRISM_COROUTER_MODELS_RESOURCE_ID) && url.pathname.endsWith('/en.json')) {
      return Response.json(
        envelope(PRISM_COROUTER_MODELS_RESOURCE_ID, 'dev', 'en', 2, '1.1.0-models', { models: sampleModels }),
      );
    }
    if (url.pathname.includes(desktopResourceId) && url.pathname.endsWith('/zh.json')) {
      return Response.json(
        envelope(desktopResourceId, 'dev', 'zh', 1, '1.0.0-desktop', {
          checkoutMode: 'console',
          presetsUsd: [25, 50, 100, 250, 500],
          minCustomUsd: 15,
          largeAmountThresholdUsd: 1500,
          firstTopUpBonusPercent: 60,
          salesContactEmail: 'enterprise@open-design.ai',
          copy: { title: 'OpenTV 余额充值' },
        }),
      );
    }
    return new Response(null, { status: 404 });
  });

  const config = await getOpenTvPricingConfig({
    environment: 'dev',
    locale: 'zh-CN',
    desktopPricingResourceId: desktopResourceId,
  });

  assert.equal(config.source, 'prism');
  assert.equal(config.environment, 'dev');
  assert.equal(config.locale, 'zh');
  assert.equal(config.checkoutMode, 'console');
  assert.deepEqual(config.presetsUsd, [25, 50, 100, 250, 500]);
  assert.equal(config.minCustomUsd, 15);
  assert.equal(config.largeAmountThresholdUsd, 1500);
  assert.equal(config.firstTopUpBonusPercent, 60);
  assert.equal(config.salesContactEmail, 'enterprise@open-design.ai');
  assert.deepEqual(config.copyOverrides, { title: 'OpenTV 余额充值' });
  assert.deepEqual(config.repeatTiers, [
    { minimum: 200, percent: 12, title: '轻量', badge: '赠 12%' },
    { minimum: 1000, percent: 22, title: '重度', badge: '赠 22%' },
  ]);
  assert.equal(config.modelMicrosBySlug['nano-banana-3'], 40000);
  assert.equal(config.meta.sharedPricingVersion, '2.0.0-v6');
  assert.equal(config.meta.sharedPricingSchemaVersion, 7);
  assert.equal(config.meta.modelsCatalogVersion, '1.1.0-models');
  assert.equal(config.meta.desktopPricingVersion, '1.0.0-desktop');
  assert.ok(requestedOrigins.every((origin) => origin === 'https://prism.example.invalid'));
});

test('supports v5 shared pricing payloads cleanly and never falls back from prod to dev', async (t) => {
  resetPricingCmsCache();
  resetGoPricingCache();

  const requestedOrigins: string[] = [];

  const v5Mock = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    requestedOrigins.push(url.origin);
    if (url.pathname.includes(PRISM_SHARED_PRICING_RESOURCE_ID) && url.pathname.endsWith('/en.json')) {
      return Response.json(
        envelope(PRISM_SHARED_PRICING_RESOURCE_ID, 'prod', 'en', 5, '1.0.19-v5', {
          plans: [{ id: 'go' }],
          models: [],
          faqs: [],
        }),
      );
    }
    return new Response(null, { status: 404 });
  });

  const v5Config = await getOpenTvPricingConfig({ environment: 'prod', locale: 'en-US' });
  assert.equal(v5Config.source, 'prism');
  assert.equal(v5Config.checkoutMode, 'direct');
  assert.equal(v5Config.meta.sharedPricingSchemaVersion, 5);
  assert.deepEqual(v5Config.repeatTiers, DEFAULT_REPEAT_TIERS);
  assert.ok(requestedOrigins.every((origin) => origin === 'https://r.open-design.ai'));
  v5Mock.mock.restore();

  // When Prism is completely unreachable in prod, fail closed to bundled fallback without touching dev.
  resetPricingCmsCache();
  resetGoPricingCache();
  const offlineOrigins: string[] = [];

  const offlineMock = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    offlineOrigins.push(url.origin);
    return new Response(null, { status: 503 });
  });

  const offlineConfig = await getOpenTvPricingConfig({ environment: 'prod', locale: 'ja-JP' });
  assert.equal(offlineConfig.source, 'fallback');
  assert.equal(offlineConfig.locale, 'ja');
  assert.deepEqual(offlineConfig.repeatTiers, DEFAULT_REPEAT_TIERS);
  assert.ok(offlineOrigins.every((origin) => origin === 'https://r.open-design.ai'));
  offlineMock.mock.restore();

  // `off` mode makes zero network requests.
  const offOrigins: string[] = [];
  const offMock = t.mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url);
    offOrigins.push(url.origin);
    return new Response(null, { status: 503 });
  });
  const offConfig = await getOpenTvPricingConfig({ environment: 'off', locale: 'ko-KR' });
  assert.equal(offConfig.source, 'fallback');
  assert.equal(offConfig.checkoutMode, 'direct');
  assert.equal(offConfig.environment, 'off');
  assert.equal(offOrigins.length, 0);
  offMock.mock.restore();
});

test('parses remote checkoutMode from shared pricing resource, honors forceRefresh, and falls back to console via default createServer', async (t) => {
  // 1. Unit checks for parseSharedPricingCheckoutMode priority and v5/invalid tolerance.
  assert.equal(parseSharedPricingCheckoutMode({ campaign: { topup: { checkoutMode: 'console' } } }), 'console');
  assert.equal(parseSharedPricingCheckoutMode({ desktopCheckoutMode: 'console' }), 'console');
  assert.equal(parseSharedPricingCheckoutMode({ checkoutMode: 'console' }), 'console');
  assert.equal(parseSharedPricingCheckoutMode({ campaign: { topup: { checkoutMode: 'direct' } }, checkoutMode: 'console' }), 'direct');
  assert.equal(parseSharedPricingCheckoutMode({ campaign: { topup: { checkoutMode: 'bogus' } }, plans: [] }), null);
  assert.equal(parseSharedPricingCheckoutMode({ plans: [{ id: 'go' }] }), null);

  // 2. Default createServer path (no OPENTV_PRISM_PRICING_RESOURCE_ID) reads console switch from
  //    PRISM_SHARED_PRICING_RESOURCE_ID and routes POST /api/billing/recharge to /api/v1/auth/intents.
  resetPricingCmsCache();
  resetGoPricingCache();
  const home = await mkdtemp(path.join(os.tmpdir(), 'tv-pricing-console-'));
  const fixture = manageOpenDesignFixture(t, home);
  fixture.setEnvironment({
    HOME: home,
    USERPROFILE: home,
    AMR_HOME: home,
    LOCALAPPDATA: home,
    XDG_DATA_HOME: home,
    PATH: '/usr/bin:/bin',
    OPENTV_VELA_BIN: path.join(home, 'no-vela'),
    OPENTV_TELEMETRY: '0',
    OPENTV_PRISM_ENV: 'prod',
    OPENTV_PRISM_PRICING_RESOURCE_ID: '',
  });
  await writeFile(
    path.join(home, 'config.json'),
    JSON.stringify({ profiles: { prod: { controlKey: 'mock-key', user: { id: 'owner-1', name: 'Owner' } } } }),
  );
  const workspace = {
    workspaceId: 'ws-1',
    activeWorkspaceId: 'ws-1',
    workspaceName: 'Studio',
    lifecycleState: 'active',
    permissions: { canManageBilling: true },
    workspaceMemberId: 'member-1',
    role: 'owner',
    workspaceType: 'personal',
    isDefault: true,
  };
  let remoteCheckoutMode: 'console' | 'direct' = 'console';
  const upstreamPaths: string[] = [];
  const nativeFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === '127.0.0.1') return nativeFetch(req);
    if (url.pathname.includes(PRISM_SHARED_PRICING_RESOURCE_ID)) {
      return Response.json(
        envelope(PRISM_SHARED_PRICING_RESOURCE_ID, 'prod', 'en', 7, '2.0.1', {
          plans: [],
          campaign: {
            enabled: true,
            topup: { checkoutMode: remoteCheckoutMode },
          },
        }),
      );
    }
    if (url.hostname === 'amr-api.open-design.ai') {
      upstreamPaths.push(`${req.method} ${url.pathname}`);
      if (url.pathname === '/api/v1/workspaces') return Response.json({ items: [workspace] });
      if (url.pathname.endsWith('/current')) return Response.json(workspace);
      if (url.pathname.endsWith('/billing/snapshot')) {
        return Response.json({
          ...workspace,
          wallet: { balanceUsd: '10' },
          apiWallet: { enabled: true, balanceUsd: '10' },
          plan: { tier: 'free' },
          permissions: { canRecharge: true },
        });
      }
      if (url.pathname === '/api/v1/auth/intents' && req.method === 'POST') {
        return Response.json({ intentId: 'fallback-intent-99' });
      }
      if (url.pathname.endsWith('/desktop-recharges') && req.method === 'POST') {
        return Response.json({
          operation: { operationId: '11111111-2222-4333-8444-555555555511' },
          checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_live_switch',
        });
      }
    }
    return new Response(null, { status: 404 });
  });

  const handle = await createServer({
    port: 0,
    host: '127.0.0.1',
    projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'tv.json'),
    templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
  });
  fixture.trackStudio(handle);
  const { url } = await handle.listen(0, '127.0.0.1');

  const cfgRes = await nativeFetch(`${url}/api/pricing/config?locale=en-US`);
  assert.equal(cfgRes.status, 200);
  const cfg = (await cfgRes.json()) as { source: string; checkoutMode: string };
  assert.equal(cfg.source, 'prism');
  assert.equal(cfg.checkoutMode, 'console');

  const statusRes = await nativeFetch(`${url}/api/account/status?refresh=true`);
  const { account } = (await statusRes.json()) as { account: { accountScope: string } };
  assert.ok(account.accountScope);

  const rechargeRes = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-OpenTV-Account-Scope': account.accountScope,
      Origin: url,
    },
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(rechargeRes.status, 200);
  assert.deepEqual(await rechargeRes.json(), { mode: 'intent', intentId: 'fallback-intent-99' });
  assert.ok(upstreamPaths.includes('POST /api/v1/auth/intents'));
  assert.ok(upstreamPaths.every(p => !p.includes('/desktop-recharges')));

  // 3. Ordinary GET /api/pricing/config (without refresh=true) observes direct <-> console immediately,
  //    while `?refresh=false` explicitly opts into the cached config and POST /api/billing/recharge switches live.
  remoteCheckoutMode = 'direct';
  const cachedRes = await nativeFetch(`${url}/api/pricing/config?locale=en-US&refresh=false`);
  assert.equal(((await cachedRes.json()) as { checkoutMode: string }).checkoutMode, 'console');

  const directCfgRes = await nativeFetch(`${url}/api/pricing/config?locale=en-US`);
  assert.equal(((await directCfgRes.json()) as { checkoutMode: string }).checkoutMode, 'direct');

  const directRechargeRes = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-OpenTV-Account-Scope': account.accountScope,
      Origin: url,
    },
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(directRechargeRes.status, 200);
  assert.equal(((await directRechargeRes.json()) as { mode: string }).mode, 'direct');

  // Switch back to console: ordinary GET /api/pricing/config immediately reflects console and recharge follows.
  remoteCheckoutMode = 'console';
  const consoleAgainCfg = await nativeFetch(`${url}/api/pricing/config?locale=en-US`);
  assert.equal(((await consoleAgainCfg.json()) as { checkoutMode: string }).checkoutMode, 'console');
  const consoleAgainRecharge = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-OpenTV-Account-Scope': account.accountScope,
      Origin: url,
    },
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(consoleAgainRecharge.status, 200);
  assert.deepEqual(await consoleAgainRecharge.json(), { mode: 'intent', intentId: 'fallback-intent-99' });

  // maxAgeMs: 0 forces a fresh Prism read even without forceRefresh.
  remoteCheckoutMode = 'direct';
  const freshByMaxAge = await getOpenTvPricingConfig({ environment: 'prod', locale: 'en-US', maxAgeMs: 0 });
  assert.equal(freshByMaxAge.checkoutMode, 'direct');
});

test('QA #7839355041 #2: preserves last-known console checkoutMode when shared pricing returns 503 while corouterModels returns 200, and recovers on 200', async (t) => {
  resetPricingCmsCache();
  resetGoPricingCache();

  const home = await mkdtemp(path.join(os.tmpdir(), 'tv-pricing-partial-503-'));
  const fixture = manageOpenDesignFixture(t, home);
  fixture.setEnvironment({
    HOME: home,
    USERPROFILE: home,
    AMR_HOME: home,
    LOCALAPPDATA: home,
    XDG_DATA_HOME: home,
    PATH: '/usr/bin:/bin',
    OPENTV_VELA_BIN: path.join(home, 'no-vela'),
    OPENTV_TELEMETRY: '0',
    OPENTV_PRISM_ENV: 'prod',
    OPENTV_PRISM_PRICING_RESOURCE_ID: '',
  });
  await writeFile(
    path.join(home, 'config.json'),
    JSON.stringify({ profiles: { prod: { controlKey: 'mock-key', user: { id: 'owner-1', name: 'Owner' } } } }),
  );
  const workspace = {
    workspaceId: 'ws-1',
    activeWorkspaceId: 'ws-1',
    workspaceName: 'Studio',
    lifecycleState: 'active',
    permissions: { canManageBilling: true },
    workspaceMemberId: 'member-1',
    role: 'owner',
    workspaceType: 'personal',
    isDefault: true,
  };

  let sharedState: 'console' | 'error_503' | 'direct' | 'omitted' = 'console';
  const upstreamPaths: string[] = [];
  const nativeFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === '127.0.0.1') return nativeFetch(req);
    if (url.pathname.includes(PRISM_SHARED_PRICING_RESOURCE_ID)) {
      if (sharedState === 'error_503') return new Response(null, { status: 503 });
      const topup = sharedState === 'omitted' ? {} : { checkoutMode: sharedState };
      return Response.json(
        envelope(PRISM_SHARED_PRICING_RESOURCE_ID, 'prod', 'en', 7, `2.0.${sharedState}`, {
          plans: [],
          campaign: { enabled: true, topup },
        }),
      );
    }
    if (url.pathname.includes(PRISM_COROUTER_MODELS_RESOURCE_ID)) {
      return Response.json(
        envelope(PRISM_COROUTER_MODELS_RESOURCE_ID, 'prod', 'en', 2, '1.2.0-models', { models: sampleModels }),
      );
    }
    if (url.hostname === 'amr-api.open-design.ai') {
      upstreamPaths.push(`${req.method} ${url.pathname}`);
      if (url.pathname === '/api/v1/workspaces') return Response.json({ items: [workspace] });
      if (url.pathname.endsWith('/current')) return Response.json(workspace);
      if (url.pathname.endsWith('/billing/snapshot')) {
        return Response.json({
          ...workspace,
          wallet: { balanceUsd: '10' },
          apiWallet: { enabled: true, balanceUsd: '10' },
          plan: { tier: 'free' },
          permissions: { canRecharge: true },
        });
      }
      if (url.pathname === '/api/v1/auth/intents' && req.method === 'POST') {
        return Response.json({ intentId: 'console-survived-503' });
      }
      if (url.pathname.endsWith('/desktop-recharges') && req.method === 'POST') {
        return Response.json({
          operation: { operationId: '11111111-2222-4333-8444-555555555599' },
          checkoutUrl: 'https://checkout.stripe.com/c/pay/cs_recovered_direct',
        });
      }
    }
    return new Response(null, { status: 404 });
  });

  const handle = await createServer({
    port: 0,
    host: '127.0.0.1',
    projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'tv.json'),
    templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
  });
  fixture.trackStudio(handle);
  const { url } = await handle.listen(0, '127.0.0.1');

  const statusRes = await nativeFetch(`${url}/api/account/status?refresh=true`);
  const { account } = (await statusRes.json()) as { account: { accountScope: string } };
  const rechargeHeaders = {
    'Content-Type': 'application/json',
    'X-OpenTV-Account-Scope': account.accountScope,
    Origin: url,
  };

  // 1. Load console mode and verify /auth/intents routing.
  const cfg1 = (await (await nativeFetch(`${url}/api/pricing/config?locale=en-US`)).json()) as { checkoutMode: string };
  assert.equal(cfg1.checkoutMode, 'console');
  const r1 = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: rechargeHeaders,
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(r1.status, 200);
  assert.deepEqual(await r1.json(), { mode: 'intent', intentId: 'console-survived-503' });

  // 2. Shared pricing returns 503 while corouterModels stays 200 -> checkoutMode MUST remain console (never reset to direct).
  sharedState = 'error_503';
  upstreamPaths.length = 0;
  const cfgDuring503 = (await (await nativeFetch(`${url}/api/pricing/config?locale=en-US`)).json()) as {
    checkoutMode: string;
    modelMicrosBySlug: Record<string, number>;
  };
  assert.equal(cfgDuring503.checkoutMode, 'console');
  assert.equal(cfgDuring503.modelMicrosBySlug['nano-banana-3'], 40000);
  // Even another locale falls back to lastKnownSharedByEnv's console mode during the outage.
  const zhDuring503 = (await (await nativeFetch(`${url}/api/pricing/config?locale=zh-CN`)).json()) as { checkoutMode: string };
  assert.equal(zhDuring503.checkoutMode, 'console');

  const r2 = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: rechargeHeaders,
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(r2.status, 200);
  assert.deepEqual(await r2.json(), { mode: 'intent', intentId: 'console-survived-503' });
  assert.ok(upstreamPaths.includes('POST /api/v1/auth/intents'));
  assert.ok(upstreamPaths.every(p => !p.includes('/desktop-recharges')));

  // 3. Shared pricing recovers with direct -> switches cleanly back to direct.
  sharedState = 'direct';
  upstreamPaths.length = 0;
  const cfgRecovered = (await (await nativeFetch(`${url}/api/pricing/config?locale=en-US`)).json()) as { checkoutMode: string };
  assert.equal(cfgRecovered.checkoutMode, 'direct');
  const r3 = await nativeFetch(`${url}/api/billing/recharge`, {
    method: 'POST',
    headers: rechargeHeaders,
    body: JSON.stringify({ workspaceId: 'ws-1', amountUsd: 20, locale: 'en-US' }),
  });
  assert.equal(r3.status, 200);
  assert.equal(((await r3.json()) as { mode: string }).mode, 'direct');
  assert.ok(upstreamPaths.some(p => p.includes('/desktop-recharges')));

  // 4. Switch to console then recover with omitted checkoutMode -> defaults back to direct.
  sharedState = 'console';
  assert.equal(((await (await nativeFetch(`${url}/api/pricing/config?locale=en-US`)).json()) as { checkoutMode: string }).checkoutMode, 'console');
  sharedState = 'omitted';
  assert.equal(((await (await nativeFetch(`${url}/api/pricing/config?locale=en-US`)).json()) as { checkoutMode: string }).checkoutMode, 'direct');
});

test('repeat bonus tiers require integer bonusPercent and match highest minimum threshold like AMR', () => {
  assert.equal(
    parseSharedPricingRepeatTiers({
      campaign: { topup: { tiers: [{ amountUsd: 200, bonusPercent: 12.5 }] } },
    }),
    null,
  );
  // Matches AMR manualRechargeTier: pick the highest minimum <= amount even if percentages are non-monotonic.
  assert.equal(
    repeatPercent(500, [
      { minimum: 200, percent: 25 },
      { minimum: 500, percent: 15 },
    ]),
    15,
  );
  assert.equal(repeatPercent(199), 0);
  assert.equal(repeatPercent(200), 10);
  assert.equal(repeatPercent(3000), 25);
});
