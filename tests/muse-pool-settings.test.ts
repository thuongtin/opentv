import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { browserTestConfig, launchBrowser, resolveChromeBinary } from './helpers/browser.ts';
import { createServer } from '../server/index.ts';
import { detectLocalVideoEngine } from '../server/providers/local-video.ts';
import { readMusePoolStatus } from '../server/providers/muse-pool.ts';
import { musePoolStatusFor } from '../server/providers/status-routes.ts';
import { ProviderService } from '../server/providers/store.ts';
import { isMusePoolProvider, summarizeMusePoolStatus } from '../shared/muse-pool.ts';
import { getTranslations } from '../web/src/i18n/index.ts';
import { musePoolText } from '../web/src/i18n/muse-pool.ts';
import type { ProviderConfig } from '../shared/types.ts';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WEB_DIST_DIR = path.join(REPO_ROOT, 'web', 'dist');
const TOKEN = 'synthetic-muse-token-0123456789';

const POOL_STATUS = {
  ready_accounts: 5,
  cooldown_accounts: 1,
  running_jobs: 2,
  models: ['muse-spark', 'muse-image-2.0', 'muse-video-2.0'],
  accounts: [{ label: 'private-account-label', status: 'ready' }],
  pool: { total_accounts: 6, max_media_concurrency: 3, paused: false, port: 8317 },
};

describe('Muse Pool settings card', () => {
  const servers: http.Server[] = [];
  const dirs: string[] = [];
  after(async () => {
    await Promise.all(servers.map((s) => new Promise<void>((resolve) => s.close(() => resolve()))));
    await Promise.all(dirs.map((d) => rm(d, { recursive: true, force: true })));
  });

  async function tempDir(prefix: string) {
    const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
    dirs.push(dir);
    return dir;
  }

  /** Loopback stand-in for the Muse Accounts gateway. It never reaches Meta. */
  async function fakeGateway(statusCode = 200) {
    const seen: Array<string | undefined> = [];
    const server = http.createServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (url.pathname === '/v1/pool/status') {
        seen.push(req.headers.authorization);
        if (req.headers.authorization !== `Bearer ${TOKEN}`) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end('{"error":"unauthorized"}');
          return;
        }
        res.writeHead(statusCode, { 'Content-Type': 'application/json' });
        res.end(statusCode === 200 ? JSON.stringify(POOL_STATUS) : '{}');
        return;
      }
      if (url.pathname === '/v1/models') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: POOL_STATUS.models.map((id) => ({ id: `muse-pool/${id}` })) }));
        return;
      }
      res.writeHead(404);
      res.end();
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    return { baseUrl: `http://127.0.0.1:${port}/v1`, port, seen };
  }

  it('picks the same engine as the server for every local-video provider shape', () => {
    const fixtures: Array<Partial<ProviderConfig> & { kind: ProviderConfig['kind'] }> = [
      { id: 'muse-pool', kind: 'local-video' },
      { id: 'my-pool', kind: 'local-video', notes: 'engine=muse-pool' },
      { id: 'my-pool', kind: 'local-video', notes: 'provider=muse-pool' },
      { id: 'my-pool', kind: 'local-video', notes: 'routed through muse-pool' },
      { id: 'muse-pool', kind: 'local-video', notes: 'engine=comfyui' },
      { id: 'local-minimax-h3', kind: 'local-video', baseUrl: 'http://127.0.0.1:8000' },
      { id: 'local-minimax-h3', kind: 'local-video', notes: 'engine=h3c' },
      { id: 'custom-video', kind: 'local-video', baseUrl: 'h3c://local' },
    ];
    for (const provider of fixtures) {
      const server = detectLocalVideoEngine({ baseUrl: provider.baseUrl ?? '', notes: provider.notes, id: provider.id }) === 'muse-pool';
      assert.equal(isMusePoolProvider(provider), server, JSON.stringify(provider));
    }
    assert.equal(isMusePoolProvider({ id: 'muse-pool', kind: 'openai-compatible' }), false);
    assert.equal(isMusePoolProvider(null), false);
  });

  it('summarizes pool status as counts without account labels', () => {
    const summary = summarizeMusePoolStatus(POOL_STATUS);
    assert.deepEqual(summary, { readyAccounts: 5, totalAccounts: 6, cooldownAccounts: 1, runningJobs: 2, maxConcurrency: 3, paused: false });
    assert.doesNotMatch(JSON.stringify(summary), /private-account-label/);
    assert.equal(summarizeMusePoolStatus({ accounts: [{}, {}], ready_accounts: -1 }).totalAccounts, 2);
    assert.equal(summarizeMusePoolStatus({ accounts: [{}, {}], ready_accounts: -1 }).readyAccounts, undefined);
    assert.deepEqual(summarizeMusePoolStatus('not an object'), {
      readyAccounts: undefined, totalAccounts: undefined, cooldownAccounts: undefined, runningJobs: undefined, maxConcurrency: undefined,
    });
  });

  it('reads /v1/pool/status with the saved key and reports failures without the token', async () => {
    const gateway = await fakeGateway();
    const base = { id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true, notes: 'engine=muse-pool' } as const;

    const ok = await readMusePoolStatus({ ...base, baseUrl: gateway.baseUrl, apiKey: TOKEN });
    assert.equal(ok.ok, true);
    assert.equal(ok.gateway, `127.0.0.1:${gateway.port}/v1`);
    assert.equal(ok.readyAccounts, 5);
    assert.equal(ok.totalAccounts, 6);
    assert.equal(gateway.seen.at(-1), `Bearer ${TOKEN}`);

    const denied = await readMusePoolStatus({ ...base, baseUrl: gateway.baseUrl, apiKey: 'wrong-key' });
    assert.deepEqual([denied.ok, denied.error, denied.httpStatus], [false, 'unauthorized', 401]);

    const failing = await fakeGateway(503);
    const http503 = await readMusePoolStatus({ ...base, baseUrl: failing.baseUrl, apiKey: TOKEN });
    assert.deepEqual([http503.error, http503.httpStatus], ['http', 503]);

    const closed = await fakeGateway();
    const closedServer = servers.at(-1)!;
    await new Promise<void>((resolve) => closedServer.close(() => resolve()));
    const offline = await readMusePoolStatus({ ...base, baseUrl: closed.baseUrl, apiKey: TOKEN });
    assert.deepEqual([offline.ok, offline.error, offline.gateway], [false, 'unreachable', `127.0.0.1:${closed.port}/v1`]);

    const invalid = await readMusePoolStatus({ ...base, baseUrl: 'http://evil.example.invalid:8317/v1', apiKey: TOKEN });
    assert.deepEqual([invalid.ok, invalid.error], [false, 'invalid']);

    for (const result of [ok, denied, http503, offline, invalid]) assert.doesNotMatch(JSON.stringify(result), new RegExp(TOKEN));

    const dir = await tempDir('opentv-muse-pool-status-');
    const service = new ProviderService(path.join(dir, 'config.json'));
    await service.upsertProvider({ ...base, baseUrl: gateway.baseUrl, apiKey: TOKEN });
    assert.equal((await musePoolStatusFor(service, 'muse-pool'))?.ok, true);
    assert.equal(await musePoolStatusFor(service, 'local-minimax-h3'), null);
    assert.equal(await musePoolStatusFor(service, 'missing'), null);
  });

  it('has Muse Pool copy for every supported locale, including Vietnamese', () => {
    for (const locale of ['en-US', 'zh-CN', 'ja-JP', 'ko-KR', 'vi-VN']) {
      const copy = musePoolText(locale);
      assert.ok(copy.title && copy.openHint && copy.video('4, 5'), locale);
    }
    assert.equal(musePoolText('fr-FR').title, musePoolText('en-US').title);
    assert.notEqual(musePoolText('vi-VN').openHint, musePoolText('en-US').openHint);
    // The card reads its copy through useI18n(), so every shared dictionary carries it
    for (const locale of ['en-US', 'zh-CN', 'ja-JP', 'ko-KR'] as const) {
      assert.equal(getTranslations(locale).musePool.title, musePoolText(locale).title, locale);
      assert.equal(getTranslations(locale).musePool.connected, musePoolText(locale).connected, locale);
    }
  });

  it('shows the Muse Pool card instead of the local H3 panel in headless Chrome', async (t) => {
    const chrome = resolveChromeBinary();
    if (!chrome || !existsSync(path.join(WEB_DIST_DIR, 'index.html'))) return t.skip('Requires Chrome and web/dist');

    const gateway = await fakeGateway();
    const root = await tempDir('opentv-muse-pool-ui-');
    const configPath = path.join(root, 'config.json');
    await mkdir(path.join(root, 'projects'), { recursive: true });
    const seed = new ProviderService(configPath);
    await seed.upsertProvider({ id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true, baseUrl: gateway.baseUrl, apiKey: TOKEN, notes: 'engine=muse-pool' });
    await seed.upsertProvider({ id: 'local-minimax-h3', kind: 'local-video', name: 'Local MiniMax H3 (Free)', enabled: true, baseUrl: 'http://127.0.0.1:9' });

    const handle = await createServer({
      projectsDir: path.join(root, 'projects'), configPath, templatesPath: path.join(root, 'templates.json'),
      webDistDir: WEB_DIST_DIR, prismCatalog: { env: 'off' }, enableWatcher: false, tracking: { spmA: null },
    });
    t.after(() => handle.close());
    const { url } = await handle.listen(0, '127.0.0.1');

    const browser = await launchBrowser(t, {
      executablePath: chrome, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-gpu'],
    });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 860 });
    await page.goto(`${url}/settings/providers?lang=en-US`, { waitUntil: 'domcontentloaded', timeout: 20_000 });
    await page.waitForSelector('[data-testid="settings-providers-panel"]', { timeout: 15_000 });

    const selectProvider = async (name: string) => {
      await page.waitForFunction((label) => [...document.querySelectorAll('.otv-sc-list-item-name')].some((el) => el.textContent === label), { timeout: 15_000 }, name);
      await page.evaluate((label) => {
        const item = [...document.querySelectorAll('.otv-sc-list-item-name')].find((el) => el.textContent === label);
        (item?.closest('button') as HTMLButtonElement | null)?.click();
      }, name);
    };

    await selectProvider('Muse Pool');
    await page.waitForSelector('[data-testid="muse-pool-card"]', { timeout: 15_000 });
    await page.waitForFunction((label) => document.querySelector('[data-testid="muse-pool-status"]')?.textContent === label,
      { timeout: 15_000 }, musePoolText('en-US').connected);
    await page.waitForFunction(() => document.querySelectorAll('[data-testid="muse-pool-model"]').length === 3, { timeout: 15_000 });
    assert.equal(await page.$('[data-testid="local-h3-card"]'), null, 'Muse Pool must not render the local H3 panel');

    const text = await page.$eval('[data-testid="muse-pool-card"]', (el) => el.textContent || '');
    assert.match(text, new RegExp(`127\\.0\\.0\\.1:${gateway.port}/v1`));
    assert.ok(text.includes(musePoolText('en-US').accountsValue('5', '6')), text);
    assert.doesNotMatch(text, new RegExp(TOKEN));
    assert.doesNotMatch(text, /private-account-label/);
    assert.equal(await page.$('[data-testid="muse-pool-hint"]'), null);
    const models = await page.$$eval('[data-testid="muse-pool-model"]', (rows) => rows.map((row) => row.textContent || ''));
    assert.ok(models.some((row) => /4, 5, 6, 8, 10\b.*\b30\b/.test(row)), models.join(' | '));

    const avatar = await page.$eval('.otv-sc-list-item[aria-current="true"] img', (img) => (img as HTMLImageElement).src);
    assert.match(avatar, /muse-pool/, 'Muse Pool list item uses the Muse mark');

    const screenshots = browserTestConfig.screenshots?.trim();
    if (screenshots) {
      await mkdir(screenshots, { recursive: true });
      await page.screenshot({ path: path.join(screenshots, 'muse-pool-settings.png') });
    }

    await selectProvider('Local MiniMax H3 (Free)');
    await page.waitForSelector('[data-testid="local-h3-card"]', { timeout: 15_000 });
    assert.equal(await page.$('[data-testid="muse-pool-card"]'), null, 'the H3 provider keeps its own panel');
  });
});
