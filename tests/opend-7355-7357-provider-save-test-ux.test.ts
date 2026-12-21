import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import http from 'node:http';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it, type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './helpers/browser.ts';
import { createServer } from './fixtures/server.ts';
import { compatibleCatalog } from '../shared/compatible-capabilities.ts';
import type { ProviderTestResult } from '../shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const WEB_DIST_DIR = path.join(REPO_ROOT, 'web', 'dist');

function resolveChromePath(): string | null {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ].filter((p): p is string => Boolean(p));
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

function getUnusedPort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });
}

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };

function rectsOverlap(a: Rect | null, b: Rect | null): boolean {
  if (!a || !b) return false;
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

describe('OPEND-7355 & OPEND-7357: provider save responsiveness and friendly connection errors', () => {
  const tempDirs: string[] = [];

  async function makeTempDir(prefix: string): Promise<string> {
    const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
  }

  after(async () => {
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  async function createProviderFixture(t: TestContext, providers: unknown[]) {
    const root = await makeTempDir('opentv-provider-ux-');
    const configPath = path.join(root, 'config.json');
    await writeFile(configPath, JSON.stringify({ providers }), 'utf8');
    const server = await createServer({
      configPath,
      projectsDir: path.join(root, 'projects'),
      templatesPath: path.join(root, 'templates.json'),
      enableWatcher: false,
      tracking: { spmA: null },
      prismCatalog: { env: 'off' },
    });
    t.after(async () => {
      await server.close();
    });
    const probe = async (id: string, body: Record<string, unknown> = {}): Promise<ProviderTestResult> => {
      const response = await server.app.request(`/api/providers/${encodeURIComponent(id)}/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, 200);
      const raw = await response.text();
      assert.doesNotMatch(raw, /sk-secret|user:pass/i, 'testProvider response must not leak secrets');
      return JSON.parse(raw) as ProviderTestResult;
    };
    return { server, probe, configPath };
  }

  it('OPEND-7357 wraps unreachable local-video ECONNREFUSED instead of raw fetch failed', async (t) => {
    const deadPort = await getUnusedPort();
    const { probe } = await createProviderFixture(t, [
      {
        id: 'local-minimax-h3',
        kind: 'local-video',
        name: 'Minimax',
        enabled: true,
        baseUrl: `http://127.0.0.1:${deadPort}`,
        notes: 'engine=freevideo',
      },
    ]);

    const res = await probe('local-minimax-h3');
    assert.equal(res.ok, false);
    assert.equal(res.errorCode, 'connection_refused');
    assert.equal(res.isLocalEndpoint, true);
    assert.equal(res.errorTarget, `127.0.0.1:${deadPort}`);
    assert.doesNotMatch(res.message, /\bfetch failed\b/i);
    assert.match(res.message, /无法连接到本地服务/);
    assert.ok(res.message.includes(`127.0.0.1:${deadPort}`));
  });

  it('OPEND-7357 classifies AggregateError, DNS, timeout, TLS, and remote fetch errors without leaking secrets', async (t) => {
    const { probe } = await createProviderFixture(t, [
      {
        id: 'local-sglang',
        kind: 'local-video',
        name: 'Local SGLang',
        enabled: true,
        baseUrl: 'http://localhost:30000',
        notes: 'engine=sglang',
      },
      {
        id: 'remote-relay',
        kind: 'openai-compatible',
        name: 'Remote Relay',
        enabled: true,
        baseUrl: 'https://user:pass@relay.example.invalid:8443/v1?token=sk-secret',
        apiKey: 'sk-secret-key-999',
      },
      {
        id: 'atlascloud',
        kind: 'atlascloud',
        name: 'AtlasCloud',
        enabled: true,
        baseUrl: 'https://api.atlascloud.invalid',
        apiKey: 'sk-secret-atlas',
      },
    ]);

    // 1. Dual-stack localhost AggregateError(ECONNREFUSED)
    {
      const err1 = Object.assign(new Error('connect ECONNREFUSED ::1:30000'), { code: 'ECONNREFUSED' });
      const err2 = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:30000'), { code: 'ECONNREFUSED' });
      const agg = new AggregateError([err1, err2], '');
      const fetchErr = new TypeError('fetch failed', { cause: agg });
      const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw fetchErr;
      });
      const res = await probe('local-sglang');
      mock.mock.restore();
      assert.equal(res.ok, false);
      assert.equal(res.errorCode, 'connection_refused');
      assert.equal(res.isLocalEndpoint, true);
      assert.equal(res.errorTarget, 'localhost:30000');
      assert.doesNotMatch(res.message, /\bfetch failed\b/i);
    }

    // 2. Remote DNS ENOTFOUND (must strip credentials/query from errorTarget)
    {
      const cause = Object.assign(new Error('getaddrinfo ENOTFOUND relay.example.invalid'), { code: 'ENOTFOUND' });
      const fetchErr = new TypeError('fetch failed', { cause });
      const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw fetchErr;
      });
      const res = await probe('remote-relay');
      mock.mock.restore();
      assert.equal(res.ok, false);
      assert.equal(res.errorCode, 'dns_not_found');
      assert.equal(res.isLocalEndpoint, false);
      assert.equal(res.errorTarget, 'relay.example.invalid:8443');
      assert.doesNotMatch(res.message, /\bfetch failed\b|user:pass|sk-secret/i);
      assert.match(res.message, /无法解析服务域名/);
    }

    // 3. TimeoutError / AbortError
    {
      const timeoutErr = new DOMException('The operation was aborted due to timeout', 'TimeoutError');
      const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw timeoutErr;
      });
      const res = await probe('remote-relay');
      mock.mock.restore();
      assert.equal(res.ok, false);
      assert.equal(res.errorCode, 'timeout');
      assert.equal(res.isLocalEndpoint, false);
      assert.match(res.message, /超时/);
    }

    // 4. TLS error
    {
      const cause = Object.assign(new Error('self-signed certificate'), { code: 'DEPTH_ZERO_SELF_SIGNED_CERT' });
      const fetchErr = new TypeError('fetch failed', { cause });
      const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw fetchErr;
      });
      const res = await probe('remote-relay');
      mock.mock.restore();
      assert.equal(res.ok, false);
      assert.equal(res.errorCode, 'tls_error');
      assert.match(res.message, /TLS|证书/);
    }

    // 5. AtlasCloud bare fetch failed (both saved and draft preview paths)
    {
      const fetchErr = new TypeError('fetch failed');
      const mock = t.mock.method(globalThis, 'fetch', async () => {
        throw fetchErr;
      });
      const res = await probe('atlascloud');
      const draftRes = await probe('atlascloud', { apiKey: 'sk-draft-test' });
      mock.mock.restore();
      for (const item of [res, draftRes]) {
        assert.equal(item.ok, false);
        assert.equal(item.errorCode, 'network_unreachable');
        assert.equal(item.isLocalEndpoint, false);
        assert.doesNotMatch(item.message, /\bfetch failed\b|sk-draft-test/i);
        assert.match(item.message, /无法连接到供应商服务/);
      }
    }

    // 6. Unmocked real Node fetch with embedded credentials, invalid header apiKey, and local-video h3c:// draft
    {
      const credRes = await probe('remote-relay');
      assert.equal(credRes.ok, false);
      assert.equal(credRes.errorCode, 'invalid_url');
      assert.doesNotMatch(credRes.message, /user:pass|sk-secret/i);

      const badKeyLocal = await probe('local-sglang', { apiKey: 'sk-secret-local\r\nX-Injected: 1' });
      assert.equal(badKeyLocal.ok, false);
      assert.equal(badKeyLocal.message, 'Invalid API key.');

      const nulKeyRemote = await probe('remote-relay', { apiKey: 'sk-secret\x00nul' });
      assert.equal(nulKeyRemote.ok, false);
      assert.equal(nulKeyRemote.message, 'Invalid API key.');

      const draftH3c = await probe('local-sglang', { baseUrl: 'h3c:///etc/passwd' });
      assert.equal(draftH3c.ok, false);
      assert.equal(draftH3c.errorCode, 'invalid_url');
      assert.doesNotMatch(draftH3c.message, /\/etc\/passwd/);
    }
  });

  it('shows Base URL warnings only for manual overrides, including legacy entries', async t => {
    const chromePath = resolveChromePath();
    if (!existsSync(path.join(WEB_DIST_DIR, 'index.html')) || !chromePath) return t.skip('Requires web/dist and Chrome');
    const snapshots = ['catalog', 'known', 'name', 'fallback'].map(source => ({
      id: source, modality: 'image', compatible: { source, protocol: 'images', declared: {} },
    }));
    const manual = { id: 'alias', modality: 'image', compatible: { source: 'manual', protocol: 'images', declared: {} } };
    const cases = [
      { name: 'Snapshot only', customModels: snapshots, warn: false },
      { name: 'Mixed entries', customModels: [...snapshots, manual], warn: true },
      { name: 'Legacy override', customModels: [{ id: 'legacy', modality: 'image' }], warn: true },
    ];
    const { server } = await createProviderFixture(t, cases.map(({ name, customModels }, index) => ({
      id: 'gateway-' + index, name, customModels, kind: 'openai-compatible', enabled: false, baseUrl: 'https://studio.example/v1',
    })));
    await server.providers.updateUserSettings({ locale: 'en-US' });
    const { url } = await server.listen(0, '127.0.0.1');
    const browser = await launchBrowser(t, { executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.goto(url + '/settings/providers', { waitUntil: 'domcontentloaded' });
    for (const { name, warn } of cases) {
      await page.waitForFunction(label => [...document.querySelectorAll('.otv-sc-list-item')].some(el => el.textContent?.includes(label)), {}, name);
      await page.evaluate(label => [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-item')]
        .find(el => el.textContent?.includes(label))!.click(), name);
      const input = 'input[placeholder="https://api.example.com/v1"]';
      await page.waitForSelector(input);
      for (const [address, message] of [['https://studio.example:8443/v2', /review/i], ['https://other.example/v1', /removes/i]] as const) {
        await page.$eval(input, el => (el as HTMLInputElement).select());
        await page.keyboard.type(address);
        assert.equal(await page.$eval(input, el => (el as HTMLInputElement).value), address);
        const alerts = await page.$$eval('[role="alert"].otv-sc-connection', els => els.map(el => el.textContent!));
        if (warn) assert.match(alerts[0], message, name);
        else assert.deepEqual(alerts, [], name);
      }
    }
    await page.close();
  });

  it('promotes only the fields confirmed in the editor and distinguishes path edits from gateway changes', async t => {
    const chromePath = resolveChromePath();
    if (!existsSync(path.join(WEB_DIST_DIR, 'index.html')) || !chromePath) return t.skip('Requires web/dist and Chrome');
    const baseUrl = 'https://studio.example/v1';
    const snapshots = (['catalog', 'name', 'known', 'fallback'] as const).map(source => ({
      id: source, modality: 'image', supportedModes: ['text-to-image'], categories: ['TEXT-TO-IMAGE'],
      available: false, disabledReason: 'Old restriction', unavailableReason: 'Old restriction',
      capabilities: { supportsImageEdits: false, maxInputImages: 0 },
      compatible: { source, protocol: 'images', declared: { protocol: 'openai-images-edit-json', available: false,
        supportedModes: ['text-to-image'], supportsImageEdits: false, maxInputImages: 0 } },
    }));
    t.mock.method(globalThis, 'fetch', async () => Response.json({ data: [{ id: 'studio-chat', type: 'text' }] }));
    const { server } = await createProviderFixture(t, [
      { id: 'studio', name: 'Studio', kind: 'openai-compatible', enabled: true, baseUrl, customModels: [
        ...snapshots,
        { id: 'tts-1', modality: 'audio', supportsAudioOutput: false },
        { id: 'my-i2v-video', modality: 'video', available: false, disabledReason: 'Stale mode',
          capabilities: { maxInputImages: 0, maxInputVideos: 0 },
          compatible: { source: 'name', protocol: 'unsupported', declared: {} } },
      ] },
    ]);
    const { url } = await server.listen(0, '127.0.0.1');
    const browser = await launchBrowser(t, { executablePath: chromePath, headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1100, height: 800 });
    await server.providers.updateUserSettings({ locale: 'en-US' });
    await page.goto(url + '/settings/providers', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => [...document.querySelectorAll('.otv-sc-list-item')].some(el => el.textContent?.includes('Studio')));
    await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-item')]
      .find(el => el.textContent?.includes('Studio'))!.click());
    const click = async (id: string) => (await page.waitForSelector(`[data-testid="${id}"]:not(:disabled)`, { visible: true }))!.click();
    const editor = '[data-testid="model-declaration"]';
    for (const { id } of snapshots) {
      await click('declare-model');
      await page.type(editor + ' input[list]', id);
      assert.equal(await page.$eval('[data-testid="declaration-protocol"]', el => el.getAttribute('data-value')), '', id);
      assert.equal(await page.$eval(editor + ' input[inputmode]', el => (el as HTMLInputElement).value), '', id);
      if (id !== 'catalog') {
        await click('declaration-protocol');
        const option = 'declaration-protocol-option-openai-images-edit';
        await page.waitForSelector(`[data-testid="${option}"]`);
        assert.match(await page.$eval(`[data-testid="${option}"]`, el => el.textContent!), /openai-images-edit.+multipart/i);
        await click(option);
      }
      await click('save-declaration');
      await page.waitForSelector(editor, { hidden: true });
    }
    for (const id of ['tts-1', 'my-i2v-video']) {
      await click('declare-model');
      await page.type(editor + ' input[list]', id);
      await click('save-declaration');
      await page.waitForSelector(editor, { hidden: true });
    }
    const customModels = (await server.providers.listProviders()).find(p => p.id === 'studio')!.customModels!;
    assert.equal(customModels.length, snapshots.length + 2);
    for (const row of customModels) {
      if (row.id === 'tts-1') {
        assert.equal(row.compatible?.declared.supportsAudioOutput, false);
        continue;
      }
      if (row.id === 'my-i2v-video') {
        assert.deepEqual(row.compatible, { source: 'manual', protocol: 'openai-videos', declared: { modality: 'video' } });
        assert.deepEqual([row.available, row.disabledReason, row.capabilities], [undefined, undefined, undefined]);
        continue;
      }
      const edit = row.id !== 'catalog';
      assert.equal(row.compatible?.source, 'manual');
      assert.deepEqual(row.compatible?.declared, edit
        ? { modality: 'image', protocol: 'openai-images-edit', supportsImageEdits: true } : { modality: 'image' });
      assert.deepEqual(row.categories, []);
      for (const key of ['available', 'disabledReason', 'unavailableReason', 'capabilities', 'supportedModes'] as const) {
        assert.equal(row[key], undefined, row.id + ': ' + key);
      }
      const [model] = compatibleCatalog({ providerId: 'studio', baseUrl, customModels: [row] }, new Map());
      assert.equal(model.capabilities?.supportsImageEdits, edit);
      assert.notEqual(model.available, false);
    }
    // A missing credential must be diagnosed from the current provider, not the old snapshot.
    await server.providers.upsertProvider({ id: 'openai', enabled: true, customModels });
    const listed = await server.providers.listModels({ providerId: 'openai' });
    const current = listed.find(m => m.id === 'name')!;
    assert.match(current.disabledReason!, /API key/i);
    assert.match(current.unavailableReason!, /API key/i);
    const chat = '[data-model-id="studio-chat"]';
    await page.waitForSelector(chat);
    assert.match(await page.$eval(chat + ' .otv-sc-model-meta', el => el.textContent!), /chat-completions/);
    await page.click(chat + ' button[title="Model capabilities"]');
    assert.equal(await page.$eval(editor + ' input[list]', el => (el as HTMLInputElement).value), 'studio-chat');
    for (const [address, warning] of [['https://studio.example:8888/v2', /review/i], ['https://other.example/v1', /removes/i]] as const) {
      await page.$eval('input[placeholder="https://api.example.com/v1"]', el => (el as HTMLInputElement).select());
      await page.keyboard.type(address);
      assert.match(await page.$eval('[role="alert"].otv-sc-connection', el => el.textContent!), warning);
    }
    await page.close();
  });

  it('OPEND-7355 & OPEND-7357 browser E2E: fast provider save with loading state, friendly test error, and non-overlapping settings toasts', async (t) => {
    const chromePath = resolveChromePath();
    if (!existsSync(path.join(WEB_DIST_DIR, 'index.html')) || !chromePath) {
      t.skip('Requires built web/dist and local Chrome binary');
      return;
    }

    const activeTimers = new Set<ReturnType<typeof setTimeout>>();
    const slowServer = http.createServer((req, res) => {
      if (req.url?.endsWith('/models')) {
        const timer = setTimeout(() => {
          activeTimers.delete(timer);
          if (res.destroyed || res.writableEnded) return;
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ data: Array.from({ length: 205 }, (_, i) => ({ id: `slow-model-${i + 1}` })) }));
        }, 3000);
        timer.unref();
        activeTimers.add(timer);
        req.on('close', () => {
          clearTimeout(timer);
          activeTimers.delete(timer);
        });
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
    await new Promise<void>((resolve) => slowServer.listen(0, '127.0.0.1', () => resolve()));
    const slowPort = (slowServer.address() as net.AddressInfo).port;
    const deadPort = await getUnusedPort();

    const root = await makeTempDir('opentv-provider-e2e-');
    const configPath = path.join(root, 'config.json');
    const seedProviders = () =>
      writeFile(
        configPath,
        JSON.stringify({
          providers: [
            { id: 'empty-url', name: 'Empty URL', kind: 'openai-compatible', enabled: false },
            {
              id: 'local-minimax-h3',
              kind: 'local-video',
              name: 'Minimax',
              enabled: true,
              baseUrl: `http://127.0.0.1:${deadPort}`,
              notes: 'engine=freevideo',
            },
            {
              id: 'atlascloud',
              kind: 'atlascloud',
              name: 'AtlasCloud',
              enabled: false,
              baseUrl: 'https://api.atlascloud.ai',
            },
          ],
        }),
        'utf8',
      );
    await seedProviders();

    const handle = await createServer({
      port: 0,
      host: '127.0.0.1',
      configPath,
      projectsDir: path.join(root, 'projects'),
      templatesPath: path.join(root, 'templates.json'),
      webDistDir: WEB_DIST_DIR,
      enableWatcher: false,
      tracking: { spmA: null },
      prismCatalog: { env: 'off' },
    });
    const { url } = await handle.listen(0, '127.0.0.1');

    const browser = await launchBrowser(t, {
      executablePath: chromePath,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    });

    t.after(async () => {
      for (const timer of activeTimers) clearTimeout(timer);
      activeTimers.clear();
      await handle.close();
      slowServer.closeAllConnections?.();
      await new Promise<void>((resolve) => slowServer.close(() => resolve()));
    });
    for (const theme of ['dark', 'light'] as const) {
      await seedProviders();
      handle.providers.clearModelCatalogCache();

      const page = await browser.newPage();
      await page.setViewport({ width: 1280, height: 800 });

      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err instanceof Error ? err.message : String(err)));

      await page.evaluateOnNewDocument((mode) => {
        localStorage.setItem('opentv:theme', mode);
        localStorage.setItem('opentv:locale', 'zh-CN');
        const url = new URL(location.href); url.searchParams.set('lang', 'zh-CN'); history.replaceState(null, '', url);
      }, theme);

      await page.goto(`${url}/settings/providers?theme=${theme}`, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('[data-testid="settings-providers-panel"] .otv-sc-list-item', { timeout: 15_000 });

      await page.evaluate(() => [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-item')]
        .find(el => el.textContent?.includes('Empty URL'))!.click());
      await page.waitForSelector('[data-testid="declare-model"]');
      assert.ok(await page.$('[data-testid="declare-model"]:disabled'));

      // 1. OPEND-7357: Click "测试连接" on stopped local-video provider
      await page.evaluate(() => {
        const item = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-item')].find((el) =>
          (el.textContent || '').includes('Minimax'),
        );
        item?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('.otv-sc-detail-title')?.textContent?.includes('Minimax'),
        { timeout: 5_000 },
      );

      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-header button')].find((b) =>
          (b.textContent || '').includes('测试连接'),
        );
        btn?.click();
      });
      await page.waitForSelector('.otv-sc-provider-error', { timeout: 8_000 });

      const testFeedback = await page.evaluate(() => {
        const rect = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        return {
          text: document.querySelector('.otv-sc-provider-error')?.textContent?.trim() ?? '',
          alertRect: rect('.otv-sc-provider-error'),
          headerRect: rect('.otv-sc-detail-header'),
          titleRect: rect('.otv-sc-detail-title'),
        };
      });
      assert.doesNotMatch(testFeedback.text, /\bfetch failed\b/i, `${theme}: must not show raw fetch failed`);
      assert.match(testFeedback.text, /无法连接到本地服务/, `${theme}: must show localized Chinese guidance`);
      assert.ok(testFeedback.text.includes(`127.0.0.1:${deadPort}`), `${theme}: should include sanitized host:port`);
      assert.equal(rectsOverlap(testFeedback.alertRect, testFeedback.headerRect), false);
      assert.equal(rectsOverlap(testFeedback.alertRect, testFeedback.titleRect), false);

      // 2. OPEND-7355: Add custom provider with 3s slow remote /models -> fast close + loading/disabled + non-overlapping toast
      // Use a deterministic gate on POST /api/providers so mid-submit loading/disabled assertions are race-free on CI.
      let postProviderCount = 0;
      const postStarted = Promise.withResolvers<void>();
      const postGate = Promise.withResolvers<void>();
      const onRequest = (req: import('puppeteer-core').HTTPRequest) => {
        if (req.method() === 'POST' && req.url().endsWith('/api/providers')) {
          postProviderCount += 1;
          postStarted.resolve();
          void postGate.promise.then(() => req.continue().catch(() => undefined));
          return;
        }
        void req.continue().catch(() => undefined);
      };
      await page.setRequestInterception(true);
      page.on('request', onRequest);

      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-footer button')].find((b) =>
          (b.textContent || '').includes('添加供应商'),
        );
        btn?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('.otv-sc-page-title')?.textContent?.includes('添加模型供应商'),
        { timeout: 5_000 },
      );

      const inputs = await page.$$('.otv-sc-form-grid input');
      await inputs[0].type(`Slow Gateway ${theme}`);
      await inputs[1].type(`http://127.0.0.1:${slowPort}/v1`);
      await inputs[2].type('sk-demo-123456');

      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-inner button')].find((b) =>
          (b.textContent || '').includes('保存供应商'),
        );
        btn?.click();
        // Rapid second click must be ignored while saving
        btn?.click();
      });

      await postStarted.promise;
      await page.waitForFunction(
        () => {
          const buttons = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-inner .otv-sc-row-actions button')];
          return buttons.length === 2 && buttons[1].disabled && (buttons[1].textContent || '').includes('保存中');
        },
        { timeout: 5_000 },
      );
      const midSubmit = await page.evaluate(() => {
        const buttons = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-inner .otv-sc-row-actions button')];
        return buttons.map((b) => ({ text: b.textContent?.trim() ?? '', disabled: b.disabled }));
      });
      assert.equal(midSubmit.length, 2, `${theme}: expected Cancel and Save buttons`);
      assert.equal(midSubmit[0].disabled, true, `${theme}: Cancel button must be disabled while saving`);
      assert.equal(midSubmit[1].disabled, true, `${theme}: Save button must be disabled while saving`);
      assert.match(midSubmit[1].text, /保存中/, `${theme}: Save button must show saving label immediately`);

      const saveUnblockedAt = Date.now();
      postGate.resolve();

      await page.waitForFunction(
        () => !document.querySelector('.otv-sc-page-title')?.textContent?.includes('添加模型供应商'),
        { timeout: 5_000 },
      );
      const closeElapsedMs = Date.now() - saveUnblockedAt;
      assert.ok(
        closeElapsedMs < 1500,
        `${theme}: form closed in ${closeElapsedMs}ms, must NOT wait for 3000ms remote /models fetch`,
      );
      assert.equal(postProviderCount, 1, `${theme}: rapid double-click must only send 1 POST /api/providers`);

      // Verify success toast is visible and has ZERO overlap with provider title / header / top bar
      await page.waitForSelector('.otv-toast', { timeout: 3_000 });
      const toastBounds = await page.evaluate(() => {
        const rect = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        return {
          toastText: document.querySelector('.otv-toast')?.textContent?.trim() ?? '',
          toastRect: rect('.otv-toast'),
          titleRect: rect('.otv-sc-detail-title'),
          headerRect: rect('.otv-sc-detail-header'),
          topBarRect: rect('.otv-row1'),
          viewport: { width: window.innerWidth, height: window.innerHeight },
        };
      });
      assert.match(toastBounds.toastText, /已添加供应商/);
      assert.ok(toastBounds.toastRect, `${theme}: toast must be rendered`);
      assert.equal(rectsOverlap(toastBounds.toastRect, toastBounds.titleRect), false, `${theme}: toast must not overlap provider title`);
      assert.equal(rectsOverlap(toastBounds.toastRect, toastBounds.headerRect), false, `${theme}: toast must not overlap detail header`);
      assert.equal(rectsOverlap(toastBounds.toastRect, toastBounds.topBarRect), false, `${theme}: toast must not overlap top bar`);
      assert.ok(
        toastBounds.toastRect.left >= 0 &&
          toastBounds.toastRect.top >= 0 &&
          toastBounds.toastRect.right <= toastBounds.viewport.width &&
          toastBounds.toastRect.bottom <= toastBounds.viewport.height,
        `${theme}: toast must not clip outside viewport`,
      );

      // Background refresh must still populate the remote models after ~3s with 0 page errors
      await page.waitForFunction(() => document.body.innerText.includes('slow-model-1'), { timeout: 8_000 });

      const fallback = '[data-model-id="slow-model-2"][data-available="true"]';
      const badge = fallback + ' [data-testid="model-type-unconfirmed"]';
      await page.hover(badge);
      assert.equal(await page.$eval(badge, el => el.textContent), '类型待确认');
      assert.match(await page.$eval(badge, el => el.getAttribute('title') ?? ''), /未提供.*模型类型.*文本模型/);
      assert.ok(await page.$(fallback + ' button.otv-sc-default-btn:enabled'));

      // Search must reach models outside the first batch, even without expanding it.
      const rows = '.otv-sc-model-row';
      const more = '.otv-sc-model-more button';
      const modelSearch = '[data-testid="settings-model-search-input"]';
      assert.equal((await page.$$(rows)).length, 100);
      await page.type(modelSearch, 'slow-model-205');
      await page.waitForSelector('[data-model-id="slow-model-205"]', { timeout: 3000 });
      await page.keyboard.press('Escape');
      await page.click(more);
      await page.click(more);
      assert.equal((await page.$$(rows)).length, 205);
      assert.equal(await page.$(more), null);
      const providerSearch = '[data-testid="settings-provider-search-input"]';
      await page.type(providerSearch, 'AtlasCloud');
      assert.equal(await page.$eval('.otv-sc-detail-title', el => el.textContent), 'AtlasCloud');
      assert.equal(await page.$eval('.otv-sc-detail-col', el => el.scrollTop), 0);
      await page.type(providerSearch, '-unmatched');
      assert.equal(await page.$('.otv-sc-detail-header'), null);
      await page.click('[data-testid="settings-provider-search-clear"]');

      // 3. OPEND-7357: Also verify error Toast in Settings has ZERO overlap with header/topBar
      page.off('request', onRequest);
      await page.setRequestInterception(false);
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-footer button')].find((b) =>
          (b.textContent || '').includes('添加供应商'),
        );
        btn?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('.otv-sc-page-title')?.textContent?.includes('添加模型供应商'),
        { timeout: 5_000 },
      );
      const dupInputs = await page.$$('.otv-sc-form-grid input');
      await dupInputs[0].type(`Slow Gateway ${theme}`);
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-inner button')].find((b) =>
          (b.textContent || '').includes('保存供应商'),
        );
        btn?.click();
      });
      await page.waitForSelector('.otv-toast[data-variant="error"]', { timeout: 5_000 });
      const errToastBounds = await page.evaluate(() => {
        const rect = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
        };
        return {
          toastRect: rect('.otv-toast[data-variant="error"]'),
          pageHeaderRect: rect('.otv-sc-page-header'),
          topBarRect: rect('.otv-row1'),
          viewport: { width: window.innerWidth, height: window.innerHeight },
        };
      });
      assert.ok(errToastBounds.toastRect, `${theme}: error toast must be visible`);
      assert.equal(rectsOverlap(errToastBounds.toastRect, errToastBounds.pageHeaderRect), false, `${theme}: error toast must not overlap page header`);
      assert.equal(rectsOverlap(errToastBounds.toastRect, errToastBounds.topBarRect), false, `${theme}: error toast must not overlap top bar`);
      assert.ok(
        errToastBounds.toastRect.left >= 0 &&
          errToastBounds.toastRect.top >= 0 &&
          errToastBounds.toastRect.right <= errToastBounds.viewport.width &&
          errToastBounds.toastRect.bottom <= errToastBounds.viewport.height,
        `${theme}: error toast must not clip outside viewport`,
      );

      // Also verify saving an existing provider (handleSaveProvider) does not block on 3s remote /models
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-list-item')].find((el) =>
          (el.textContent || '').includes('Slow Gateway'),
        );
        btn?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('.otv-sc-detail-title')?.textContent?.includes('Slow Gateway'),
        { timeout: 5_000 },
      );
      const editSaveStart = Date.now();
      await page.evaluate(() => {
        const btn = [...document.querySelectorAll<HTMLButtonElement>('.otv-sc-detail-header button')].find((b) =>
          (b.textContent || '').includes('保存配置'),
        );
        btn?.click();
      });
      await page.waitForFunction(
        () => document.querySelector('.otv-go-success')?.textContent?.includes('已保存'),
        { timeout: 5_000 },
      );
      const editSaveElapsedMs = Date.now() - editSaveStart;
      assert.ok(
        editSaveElapsedMs < 1500,
        `${theme}: existing provider save took ${editSaveElapsedMs}ms, must NOT wait for 3000ms remote /models fetch`,
      );

      // Only change the temporary provider created by this test.
      const toggle = '.otv-sc-detail-col [role="switch"]';
      await page.click(toggle);
      await page.waitForSelector(`${toggle}[aria-checked="false"]:enabled`);
      await page.click('.otv-sc-detail-header button:last-child');
      await page.waitForSelector('.otv-sc-detail-inner .otv-go-success');
      const gateway = async () => (await handle.providers.listProviders()).find(p => p.name === `Slow Gateway ${theme}`);
      assert.equal((await gateway())?.enabled, false);
      // A disabled gateway can be configured without probing or enabling it.
      const click = async (id: string) => {
        const button = await page.waitForSelector(`[data-testid="${id}"]`, { visible: true });
        await button!.click();
      };
      const editor = '[data-testid="model-declaration"]';
      const alias = editor + ' input[list]';
      const limit = editor + ' input[inputmode="numeric"]';
      await click('declare-model');
      await page.type(alias, 'slow-model-2');
      await click('declaration-type');
      await click('declaration-type-option-image');
      await click('declaration-protocol');
      await click('declaration-protocol-option-openai-images-edit');
      await page.type(limit, '-1');
      assert.ok(await page.$('[data-testid="save-declaration"]:disabled'));
      await page.keyboard.press('Backspace');
      await page.keyboard.press('Backspace');
      await page.keyboard.type('4');
      assert.ok(await page.$('[data-testid="save-declaration"]:enabled'));
      await click('save-declaration');
      await page.waitForSelector(editor, { hidden: true, timeout: 5000 });
      const saved = (await gateway())?.customModels?.[0];
      assert.equal(saved?.id, 'slow-model-2');
      assert.equal(saved?.modality, 'image');
      assert.equal(saved?.compatible?.declared.protocol, 'openai-images-edit');
      assert.equal(saved?.compatible?.declared.maxInputImages, 4);
      await click('declare-model');
      await page.type(alias, 'slow-model-2');
      assert.equal(await page.$eval(limit, el => (el as HTMLInputElement).value), '4');
      await click('remove-declaration');
      await page.waitForSelector(editor, { hidden: true, timeout: 5000 });
      assert.deepEqual((await gateway())?.customModels, []);
      assert.equal((await gateway())?.enabled, false);

      // Reopen legacy rows with stale modes and limits that the editor does not display.
      const provider = (await gateway())!;
      const stale = { supportsAudioOutput: false, supportsReferenceImages: false, supportsFirstLastFrame: false };
      const legacySpeech = { ...saved!, modality: 'audio' as const, categories: ['TEXT-TO-SPEECH'],
        supportedModes: ['text-to-speech'], compatible: undefined, capabilities: { maxInputImages: -1, maxInputVideos: 0 } };
      await handle.providers.upsertProvider({ id: provider.id, customModels: [
        { ...saved!, ...stale, id: 'still', supportedModes: ['text-to-image'],
          capabilities: { maxInputImages: 8, maxInputVideos: -1, supportsFirstFrame: false },
          compatible: { source: 'manual', protocol: 'images', declared: { ...stale, protocol: 'images', maxInputImages: 2,
            supportsFirstFrame: false, supportedModes: ['text-to-image'] } } },
        { ...legacySpeech, ...stale, id: 'sound', compatible: { source: 'manual', protocol: 'speech',
          declared: { ...stale, protocol: 'speech', audioTask: 'speech' } } },
        { ...legacySpeech, id: 'narrator' },
        { ...saved!, id: 'snapshot', disabledReason: 'Old mode unavailable', unavailableReason: 'Old gateway restriction',
          supportedModes: ['text-to-image'], supportsReferenceImages: false, available: false,
          capabilities: { supportsImageEdits: false, maxInputImages: 0 }, compatible: { source: 'catalog', protocol: 'images',
            declared: { protocol: 'openai-images-edit', supportedModes: ['text-to-image'], supportsImageEdits: false } } },
        { ...saved!, id: 'clip', modality: 'video', capabilities: { maxInputImages: -1, maxInputVideos: 0 },
          compatible: { source: 'manual', protocol: 'openai-videos', declared: {
            protocol: 'openai-videos', maxInputImages: 3, maxInputVideos: 4 } } },
      ] });
      await page.click('.otv-sc-detail-header button:last-child');
      await page.waitForSelector('.otv-sc-detail-inner .otv-go-success');
      // Saving an untouched automatic selection must retain legacy TTS metadata.
      await click('declare-model');
      await page.type(alias, 'narrator');
      await click('save-declaration');
      await page.waitForSelector(editor, { hidden: true, timeout: 5000 });
      const unchanged = (await gateway())!.customModels!;
      const [voice] = compatibleCatalog({ providerId: provider.id, baseUrl: provider.baseUrl!,
        customModels: unchanged.filter(row => row.id === 'narrator') }, new Map());
      assert.equal(voice.compatible?.protocol, 'openai-speech');
      assert.deepEqual(voice.supportedModes, ['text-to-speech']);
      for (const [id, protocol] of [['still', 'openai-images-edit-json'], ['sound', 'elevenlabs-sfx'],
        ['narrator', 'openai-speech'], ['clip', 'agnes-video'], ['snapshot', 'openai-images-edit']]) {
        await click('declare-model');
        await page.type(alias, id);
        const limits = await page.$$eval(limit, fields => fields.map(field => (field as HTMLInputElement).value));
        assert.deepEqual(limits, id === 'still' ? ['2'] : id === 'clip' ? ['3', '0'] : id === 'snapshot' ? [''] : []);
        if (protocol) {
          await click('declaration-protocol');
          await click('declaration-protocol-option-' + protocol);
        }
        assert.ok(await page.$('[data-testid="save-declaration"]:enabled'));
        await click('save-declaration');
        await page.waitForSelector(editor, { hidden: true, timeout: 5000 });
      }
      const customModels = (await gateway())!.customModels!;
      const catalog = compatibleCatalog({ providerId: provider.id, baseUrl: provider.baseUrl!, customModels }, new Map());
      const snapshot = catalog.find(row => row.id === 'snapshot')!;
      const promoted = customModels.find(row => row.id === 'snapshot')!;
      assert.deepEqual([promoted.disabledReason, promoted.unavailableReason], [undefined, undefined]);
      assert.equal(snapshot.capabilities?.supportsImageEdits, true);
      assert.notEqual(snapshot.available, false);
      for (const row of customModels) {
        assert.equal(row.supportedModes, undefined);
        assert.equal(row.compatible?.declared.supportedModes, undefined);
        assert.equal(row.compatible?.declared.maxInputVideos, row.id === 'clip' ? 0 : undefined);
        assert.equal(row.compatible?.declared.maxInputImages, row.id === 'still' ? 2 : row.id === 'clip' ? 3 : undefined);
        for (const flag of Object.keys(stale) as Array<keyof typeof stale>) {
          assert.equal(row[flag], undefined);
          assert.equal(row.compatible?.declared[flag], undefined);
        }
        assert.equal(row.capabilities?.supportsFirstFrame, undefined);
        assert.equal(row.compatible?.declared.supportsFirstFrame, undefined);
        assert.deepEqual(row.categories, []);
      }
      const [still, sound, narrator] = catalog;
      assert.deepEqual(still.compatible?.declared.supportedModes, ['text-to-image', 'image-to-image']);
      assert.equal(still.capabilities?.supportsImageEdits, true);
      assert.equal(sound.compatible?.protocol, 'elevenlabs-sfx');
      assert.deepEqual(narrator.categories, ['TEXT-TO-SPEECH']);
      assert.deepEqual(narrator.supportedModes, ['text-to-speech']);

      const remove = '[data-testid="settings-provider-delete"]';
      await page.click(remove);
      await page.waitForSelector('[data-testid="delete-provider-dialog-cancel"]:focus', { timeout: 3000 });
      await page.keyboard.press('Escape');
      await page.waitForSelector('[data-testid="delete-provider-dialog"]', { hidden: true });
      assert.ok(await gateway());
      await page.click(remove);
      await page.click('[data-testid="delete-provider-dialog-confirm"]');
      await page.waitForSelector('[data-testid="delete-provider-dialog"]', { hidden: true });
      assert.equal(await gateway(), undefined);

      assert.deepEqual(pageErrors, [], `${theme}: expected zero page/unhandled errors`);
      await page.close();
    }
  });
});
