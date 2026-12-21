import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { promisify } from 'node:util';
import { OpenDesignMediaError } from '../server/providers/opendesign.ts';
import { createServer } from '../server/index.ts';
import { resolveMediaBinaries, videoEncoderArgs } from '../server/media/ffmpeg.ts';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';
import { browserTestConfig } from './helpers/browser.ts';

const execFileAsync = promisify(execFile);
const WEB_DIST_DIR = path.resolve(import.meta.dirname, '../web/dist');

const executablePath = [
  browserTestConfig.executablePath,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find(file => file && existsSync(file));

async function isolatePricingPage(page: import('puppeteer-core').Page, url: string) {
  await page.setRequestInterception(true);
  page.on('request', req => {
    if (new URL(req.url()).pathname === '/api/agents') {
      void req.respond({ contentType: 'application/json', body: '{"agents":[]}' });
    } else if (req.url().startsWith(url) || req.url().startsWith('data:')) {
      void req.continue();
    } else {
      void req.abort();
    }
  });
}

async function createPricingEstimateFixture(t: TestContext) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'opentv-pricing-estimate-'));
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
  });
  await writeFile(
    path.join(home, 'config.json'),
    JSON.stringify({ profiles: { prod: { controlKey: 'mock-key', user: { id: 'owner', name: 'Test User' } } } }),
  );
  const workspace = {
    workspaceId: 'ws_plus',
    activeWorkspaceId: 'ws_plus',
    workspaceName: 'Plus Studio',
    lifecycleState: 'active',
    workspaceMemberId: 'owner',
    role: 'owner',
    workspaceType: 'personal',
    isDefault: true,
    permissions: { canManageBilling: true },
  };
  const models = [
    {
      model: 'seedance-2.6',
      kind: 'video',
      display_name: 'Seedance 2.6',
      description: 'First-release video model ($0.25/s).',
      pricing: { unit: 'per_second', display: '$0.25/s' },
      capabilities: {
        resolutions: { values: ['720p', '1080p'], default: '1080p' },
        durations: { values: [4, 5], default: 5 },
        aspect_ratios: ['9:16', '16:9'],
        max_input_images: 2,
        max_input_videos: 1,
      },
    },
    {
      model: 'happywan-lite',
      kind: 'video',
      description: '',
      capabilities: { resolutions: { values: ['480p'] }, durations: { values: [5] } },
    },
  ];
  const estimates: Array<Record<string, unknown>> = [];
  let estimateHandler: (body: Record<string, unknown>) => Record<string, unknown> = () => ({
    credits: 2000,
    exact: false,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: new Date(Date.now() + 600_000).toISOString(),
  });

  const nativeFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', async (input: string | Request, init?: RequestInit) => {
    const req = new Request(input, init);
    const url = new URL(req.url);
    if (url.hostname === '127.0.0.1') return nativeFetch(req);
    if (url.hostname !== 'amr-api.open-design.ai') return new Response(null, { status: 404 });
    if (url.pathname === '/api/v1/workspaces') return Response.json({ items: [workspace] });
    if (url.pathname.endsWith('/current')) return Response.json(workspace);
    if (url.pathname.endsWith('/billing/snapshot')) {
      return Response.json({
        ...workspace,
        wallet: { balanceUsd: '50.0000', expiresAt: '2035-01-01T00:00:00Z' },
        plan: { tier: 'plus', interval: 'monthly', status: 'active' },
      });
    }
    if (url.pathname === '/api/v1/media/models') return Response.json({ models });
    if (req.method === 'POST' && url.pathname === '/api/v1/media/pricing/estimate') {
      const body = (await req.json()) as Record<string, unknown>;
      estimates.push(body);
      return Response.json(estimateHandler(body));
    }
    return new Response(null, { status: 404 });
  });

  const studio = await createServer({
    port: 0,
    host: '127.0.0.1',
    projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'tv.json'),
    templatesPath: path.join(home, 'templates.json'),
    webDistDir: WEB_DIST_DIR,
    enableWatcher: false,
    writeRuntimeState: false,
  });
  fixture.trackStudio(studio);
  const { url } = await studio.listen(0, '127.0.0.1');
  return {
    home,
    fixture,
    studio,
    url,
    estimates,
    setEstimateHandler(fn: (body: Record<string, unknown>) => Record<string, unknown>) {
      estimateHandler = fn;
    },
  };
}

test('OPEND-7745: adopt exact=false discounted quotes, concurrency-free waivers, and forward input_video_seconds', async t => {
  const { studio, url, estimates, setEstimateHandler } = await createPricingEstimateFixture(t);
  const { accountScope } = await studio.providers.getAccountStatus();
  const futureExpiry = new Date(Date.now() + 600_000).toISOString();

  // Lite catalog fill still requires exact=true, ignores exact=false, and accepts exact=true with quote_expires_at.
  setEstimateHandler(body => ({
    credits: body.model === 'happywan-lite' ? 100 : 2000,
    exact: false,
    is_estimate: true,
    waiver_applied: false,
    model: String(body.model),
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  const catalog = await studio.providers.listModels({ providerId: 'opendesign-account', refresh: true });
  assert.equal(catalog.find(m => m.id === 'opendesign:happywan-lite')?.priceUsd, undefined);
  setEstimateHandler(body => ({
    credits: body.model === 'happywan-lite' ? 100 : 2000,
    exact: body.model === 'happywan-lite',
    is_estimate: true,
    waiver_applied: false,
    model: String(body.model),
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  const pricedCatalog = await studio.providers.listModels({ providerId: 'opendesign-account', refresh: true });
  assert.equal(pricedCatalog.find(m => m.id === 'opendesign:happywan-lite')?.priceUsd, 0.002);

  const postEstimate = async (payload: Record<string, unknown>) => {
    const response = await fetch(`${url}/api/models/estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-OpenTV-Account-Scope': accountScope! },
      body: JSON.stringify(payload),
    });
    assert.equal(response.status, 200);
    return response.json();
  };

  // 1. Non-range exact=false discounted first-release quote is adopted with expiresAt and forwards input_video_seconds.
  assert.deepEqual(
    await postEstimate({
      model: 'opendesign:seedance-2.6',
      duration: 5,
      resolution: '1080p',
      aspectRatio: '16:9',
      generateAudio: true,
      inputImages: 1,
      inputVideoSeconds: 4,
    }),
    { costUsd: 0.2, expiresAt: futureExpiry },
  );
  assert.deepEqual(estimates.at(-1), {
    mode: 'exact',
    model: 'seedance-2.6',
    operation: 'generations',
    input_images: 1,
    has_video_input: true,
    input_video_seconds: 4,
    resolution: '1080p',
    duration: 5,
    ratio: '16:9',
  });

  // 2. Range quotes remain rejected.
  setEstimateHandler(() => ({
    credits: 2000,
    exact: false,
    range: true,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: null },
  );

  // 3. Confirmed $0 Waiver with max_concurrent_tasks omitted is accepted.
  setEstimateHandler(() => ({
    credits: 0,
    exact: true,
    is_estimate: true,
    waiver_applied: true,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: 0, expiresAt: futureExpiry },
  );

  // 4. Confirmed $0 Waiver with explicit max_concurrent_tasks preserves concurrency.
  setEstimateHandler(() => ({
    credits: 0,
    exact: true,
    is_estimate: true,
    waiver_applied: true,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    max_concurrent_tasks: 3,
    quote_expires_at: futureExpiry,
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: 0, concurrency: 3, expiresAt: futureExpiry },
  );

  // 5. $0 without quote_expires_at is rejected.
  setEstimateHandler(() => ({
    credits: 0,
    exact: true,
    is_estimate: true,
    waiver_applied: true,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: null },
  );

  // 5b. Expired or wrong-workspace paid quotes are rejected.
  setEstimateHandler(() => ({
    credits: 2000,
    exact: false,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: new Date(Date.now() - 1000).toISOString(),
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: null },
  );
  setEstimateHandler(() => ({
    credits: 2000,
    exact: false,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_other',
    quote_expires_at: futureExpiry,
  }));
  assert.deepEqual(
    await postEstimate({ model: 'opendesign:seedance-2.6', duration: 5, resolution: '1080p', aspectRatio: '16:9' }),
    { costUsd: null },
  );

  // 6. Invalid inputVideoSeconds (negative or float) is rejected before calling upstream.
  const beforeInvalid = estimates.length;
  for (const badSeconds of [-1, 1.5]) {
    assert.deepEqual(
      await postEstimate({
        model: 'opendesign:seedance-2.6',
        duration: 5,
        resolution: '1080p',
        inputVideoSeconds: badSeconds,
      }),
      { costUsd: null },
    );
  }
  assert.equal(estimates.length, beforeInvalid);
});

test('OPEND-7745: dock renders concurrency-free waivers, discounted exact=false quotes, and reference-video estimates', async t => {
  if (!executablePath || !existsSync(path.join(WEB_DIST_DIR, 'index.html'))) {
    return t.skip('Requires Chrome and npm run build');
  }

  const { ffmpeg } = await resolveMediaBinaries();
  const { fixture, studio, url, estimates, setEstimateHandler, home } = await createPricingEstimateFixture(t);
  const futureExpiry = new Date(Date.now() + 600_000).toISOString();
  setEstimateHandler(() => ({
    credits: 0,
    exact: true,
    is_estimate: true,
    waiver_applied: true,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));

  const { project, canvas } = await studio.store.createProject({ name: 'Pricing Align Dock' });
  assert.ok(ffmpeg, 'ffmpeg binary must be available for video dock estimate test');
  const refMp4Path = path.join(home, 'ref.mp4');
  await execFileAsync(ffmpeg, [
    '-y', '-f', 'lavfi', '-i', 'color=c=#224466:s=64x64:d=4.2:r=10',
    ...(await videoEncoderArgs(ffmpeg, 64, 64, 10)),
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', refMp4Path,
  ]);
  const savedVideo = await studio.store.saveAssetBuffer(project.id, {
    buffer: await readFile(refMp4Path),
    filename: 'ref.mp4',
    kind: 'video',
    category: 'video',
    mimeType: 'video/mp4',
    source: 'uploaded',
    durationSec: 4.2,
  });
  await studio.store.addNode(project.id, canvas.id, {
    id: 'video',
    type: 'video',
    position: { x: 240, y: 180 },
    data: {
      label: '视频',
      nodeType: 'video',
      status: 'idle',
      model: 'opendesign:seedance-2.6',
      providerId: 'opendesign-account',
      mode: 'video-to-video',
      prompt: 'cinematic pan',
      aspectRatio: '16:9',
      resolution: '1080p',
      durationSec: 4,
      inputAssets: [
        {
          id: savedVideo.id,
          kind: 'video',
          name: savedVideo.name,
          relativePath: savedVideo.relativePath,
          durationSec: 4.2,
          createdAt: savedVideo.createdAt,
        },
      ],
    },
  });

  const browser = await fixture.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await isolatePricingPage(page, url);
  await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}`);
  await page.waitForSelector('.react-flow__node[data-id="video"]');
  await page.$eval('.react-flow__node[data-id="video"]', el => (el as HTMLElement).click());

  const expectCost = (cost: string | null) =>
    page.waitForFunction(
      text => (document.querySelector('.otv-dock-cost')?.textContent ?? null) === text,
      {},
      cost,
    );

  // Concurrency-free $0 waiver on a video-to-video node forwards rounded input_video_seconds=5.
  await expectCost('预计扣费 $0');
  assert.equal(estimates.at(-1)?.has_video_input, true);
  assert.equal(estimates.at(-1)?.input_video_seconds, 5);

  // Multi-batch concurrency-free waivers show the per-task $0 label without appending concurrency.
  await page.locator('[data-testid="dock-params-btn"]').click();
  await page.locator('button.otv-seg-btn::-p-text(2个)').click();
  await expectCost('单次预计扣费 $0');
  await page.locator('button.otv-seg-btn::-p-text(1个)').click();
  await expectCost('预计扣费 $0');

  // Concurrency-capped $0 waiver renders concurrency alongside $0.
  setEstimateHandler(() => ({
    credits: 0,
    exact: true,
    is_estimate: true,
    waiver_applied: true,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    max_concurrent_tasks: 3,
    quote_expires_at: futureExpiry,
  }));
  await page.locator('button.otv-chip::-p-text(5s)').click();
  await expectCost('预计扣费 $0 · 并发 3');

  // Non-range exact=false discounted first-release quote renders the discounted USD estimate.
  setEstimateHandler(() => ({
    credits: 2000,
    exact: false,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  await page.locator('button.otv-chip::-p-text(4s)').click();
  await expectCost('~$0.200');

  // When a video-conditioned live quote is rejected (e.g. range=true), never fall back to catalog per-output-second rate.
  setEstimateHandler(() => ({
    credits: 2000,
    exact: false,
    range: true,
    is_estimate: true,
    waiver_applied: false,
    model: 'seedance-2.6',
    workspace_id: 'ws_plus',
    quote_expires_at: futureExpiry,
  }));
  await page.locator('button.otv-chip::-p-text(5s)').click();
  await expectCost(null);
});

async function openBalanceCard(t: TestContext, credits: number, batchCount: number) {
  if (!executablePath || !existsSync(path.join(WEB_DIST_DIR, 'index.html'))) {
    t.skip('Requires Chrome and npm run build');
    return;
  }
  const { fixture, studio, url, estimates, setEstimateHandler } = await createPricingEstimateFixture(t);
  const { project, canvas } = await studio.store.createProject({ name: 'Studio' });
  await studio.store.addNode(project.id, canvas.id, {
    id: 'clip', type: 'video', position: { x: 240, y: 180 },
    data: {
      batchCount, label: 'Studio', nodeType: 'video', status: 'error', errorCode: 'insufficient_balance',
      model: 'opendesign:seedance-2.6', providerId: 'opendesign-account', mode: 'text-to-video',
      prompt: 'Pan across the skyline at dusk', resolution: '1080p', aspectRatio: '16:9', durationSec: 4,
    },
  });
  setEstimateHandler(body => ({
    model: body.model, workspace_id: 'ws_plus', credits, exact: true, waiver_applied: false,
    quote_expires_at: new Date(Date.now() + 600_000).toISOString(),
  }));
  const browser = await fixture.launchBrowser({ executablePath, headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 960 });
  await isolatePricingPage(page, url);
  await page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}?lang=en-US`);
  const card = '.react-flow__node[data-id="clip"]';
  await page.waitForSelector('[data-testid="node-error-cta-insufficient_balance"]');
  const errorText = () => page.$eval('.otv-node-error-strip', element => element.textContent);
  assert.doesNotMatch(await errorText(), /\$/);
  await page.$eval(card, element => (element as HTMLElement).click());
  const expectCost = (label: string) => page.waitForFunction(
    text => document.querySelector('.otv-dock-cost')?.textContent === text, {}, label,
  );
  await page.waitForFunction(() => document.querySelector('.otv-node-error-strip')?.textContent?.includes('$'));
  return { page, studio, estimates, setEstimateHandler, errorText, expectCost };
}

for (const [credits, count, expectedCard, expectedDock] of [
  [2025, 2, 'Estimated: $0.20 each · $0.41 total for 2', '~$0.41'],
  [99, 1, 'Estimated per run: < $0.01', '< $0.01'],
  [50, 2, 'Estimated: < $0.01 each · $0.01 total for 2', '~$0.01'],
  [1, 4, 'Estimated: < $0.01 each · < $0.01 total for 4', '< $0.01'],
] as const) {
  test(`OPEND-7632: format the 402 quote after multiplying credits (${credits} × ${count})`, async t => {
    const card = await openBalanceCard(t, credits, count);
    if (!card) return;
    const text = await card.errorText();
    assert.ok(text.includes(expectedCard), text);
    assert.equal(await card.page.$eval('.otv-dock-cost', el => el.textContent), expectedDock);
  });
}

test('OPEND-7632: a 402 reuses the scoped dock quote, prices the full batch and drops a stale estimate', async t => {
  const card = await openBalanceCard(t, 2001, 1);
  if (!card) return;
  const { page, studio, estimates, setEstimateHandler, errorText, expectCost } = card;
  assert.match(await errorText(), /Estimated per run: \$0\.20(?!\d)/);
  await expectCost('~$0.20');
  await page.locator('[data-testid="dock-params-btn"]').click();
  await page.locator('button.otv-seg-btn:not(.otv-chip)::-p-text(2)').click();
  await expectCost('~$0.40');
  assert.match(await errorText(), /\$0\.20 each · \$0\.40 total for 2/);
  assert.equal(estimates.filter(body => body.model === 'seedance-2.6').length, 1);
  setEstimateHandler(body => ({
    model: body.model, workspace_id: 'ws_plus', credits: 5000, exact: true, waiver_applied: false,
    quote_expires_at: new Date(Date.now() + 1500).toISOString(),
  }));
  await page.locator('button.otv-chip::-p-text(5s)').click();
  assert.doesNotMatch(await errorText(), /\$0\.20|\$0\.40/);
  await expectCost('~$1.00');
  assert.match(await errorText(), /\$0\.50 each · \$1\.00 total for 2/);
  setEstimateHandler(() => ({ credits: 2001, exact: true }));
  await page.waitForFunction(() => !document.querySelector('.otv-node-error-strip')?.textContent?.includes('$'));
  await expectCost('~$0.400');
  assert.doesNotMatch(await errorText(), /\$/);

  await page.locator('[data-testid="dock-params-btn"]').click();
  const run = '[data-testid="dock-run-btn"]';
  let download = false;
  t.mock.method(studio.providers, 'generateVideo', async () => {
    throw new OpenDesignMediaError('video', 402, 'Required credits: 395.', undefined, undefined, download ? 'download' : 'submit');
  });
  // Canvas events can show the amount before the job poll releases the run button.
  const rejected = page.waitForResponse(async response =>
    new URL(response.url()).pathname.startsWith('/api/jobs/') && (await response.json()).job?.status === 'error');
  await page.click(run);
  await rejected;
  await page.waitForFunction(() => document.querySelector('.otv-node-error-strip')?.textContent?.includes('395 credits'));
  assert.doesNotMatch(await errorText(), /790|\$/);
  download = true;
  await page.click(run);
  await page.waitForFunction(() => document.querySelector('.otv-node-error-strip')?.textContent?.includes('downloading failed'));
  assert.doesNotMatch(await errorText(), /395|\$|Top up|No charge/);
});
