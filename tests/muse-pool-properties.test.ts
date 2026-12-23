import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { getEventListeners } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { promisify } from 'node:util';
import type { ProviderConfig } from '../shared/types.ts';
import { selectAgentModel } from '../server/agents/pi-models.ts';
import { configureCompatibleProxy } from '../server/providers/compatible.ts';
import { generateLocalImage, generateLocalVideo, testLocalVideoConnection } from '../server/providers/local-video.ts';
import {
  clampMusePoolDuration, MUSE_POOL_ASPECT_RATIOS, MusePoolEndpointError, normalizeMusePoolLoopbackUrl,
  resolveMusePoolAspectAndSize, resolveMusePoolVideoMode, resolveSameOriginMusePoolUrl, sanitizeMusePoolErrorDetail,
} from '../server/providers/muse-pool.ts';
import { ProviderService } from '../server/providers/store.ts';

const execFileAsync = promisify(execFile);

const SYNTHETIC_MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
  0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
  0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
]);

function makePrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function readRequestBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

describe('Muse Pool Property, State-Permutation, and Loopback Security Suite', () => {
  const servers: http.Server[] = [];
  const tempDirs: string[] = [];

  async function startMockServer(
    handler: (req: http.IncomingMessage, res: http.ServerResponse) => void | Promise<void>,
  ): Promise<{ server: http.Server; port: number; baseUrl: string }> {
    const server = http.createServer((req, res) => {
      void Promise.resolve(handler(req, res)).catch((err) => {
        if (!res.headersSent) res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end(err instanceof Error ? err.message : String(err));
      });
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const addr = server.address() as AddressInfo;
    return { server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}/v1` };
  }

  after(async () => {
    for (const s of servers) {
      s.closeAllConnections?.();
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
    for (const dir of tempDirs) {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  it('clamps duration [4, 30], snaps 6 aspect ratios and WxH boundaries, and resolves video modes deterministically', () => {
    assert.equal(clampMusePoolDuration(undefined), 5);
    assert.equal(clampMusePoolDuration(Number.NaN), 5);
    assert.equal(clampMusePoolDuration(-Infinity), 4);
    assert.equal(clampMusePoolDuration(Infinity), 30);
    assert.equal(clampMusePoolDuration(-10), 4);
    assert.equal(clampMusePoolDuration(0), 4);
    assert.equal(clampMusePoolDuration(3.49), 4);
    assert.equal(clampMusePoolDuration(4), 4);
    assert.equal(clampMusePoolDuration(12.6), 13);
    assert.equal(clampMusePoolDuration(30), 30);
    assert.equal(clampMusePoolDuration(30.4), 30);
    assert.equal(clampMusePoolDuration(999), 30);

    const rand = makePrng(20261218);
    let prev = clampMusePoolDuration(-100);
    const sortedSamples = Array.from({ length: 120 }, () => (rand() - 0.25) * 60).sort((a, b) => a - b);
    for (const sample of sortedSamples) {
      const clamped = clampMusePoolDuration(sample);
      assert.ok(Number.isInteger(clamped));
      assert.ok(clamped >= 4 && clamped <= 30);
      assert.ok(clamped >= prev);
      assert.equal(clampMusePoolDuration(clamped), clamped);
      prev = clamped;
    }

    for (const ratio of MUSE_POOL_ASPECT_RATIOS) {
      const resolved = resolveMusePoolAspectAndSize(ratio, '720p');
      assert.equal(resolved.aspectRatio, ratio);
      assert.equal(resolved.width % 16, 0);
      assert.equal(resolved.height % 16, 0);
      assert.equal(resolved.size, `${resolved.width}x${resolved.height}`);
    }

    assert.equal(resolveMusePoolAspectAndSize('2520x1080').aspectRatio, '21:9');
    assert.equal(resolveMusePoolAspectAndSize('2.39:1').aspectRatio, '21:9');
    assert.equal(resolveMusePoolAspectAndSize('1920x1080').aspectRatio, '16:9');
    assert.equal(resolveMusePoolAspectAndSize('1280×720').aspectRatio, '16:9');
    assert.equal(resolveMusePoolAspectAndSize('800x600').aspectRatio, '4:3');
    assert.equal(resolveMusePoolAspectAndSize('1024x1024').aspectRatio, '1:1');
    assert.equal(resolveMusePoolAspectAndSize('600x800').aspectRatio, '3:4');
    assert.equal(resolveMusePoolAspectAndSize('1080x1920').aspectRatio, '9:16');
    assert.equal(resolveMusePoolAspectAndSize('auto').aspectRatio, '16:9');

    for (let i = 0; i < 80; i++) {
      const w = 100 + Math.floor(rand() * 3000);
      const h = 100 + Math.floor(rand() * 3000);
      const resolved = resolveMusePoolAspectAndSize(`${w}x${h}`, '720p');
      assert.ok((MUSE_POOL_ASPECT_RATIOS as readonly string[]).includes(resolved.aspectRatio));
      assert.ok(resolved.width >= 256 && resolved.height >= 256);
      assert.equal(resolved.width % 16, 0);
      assert.equal(resolved.height % 16, 0);
    }

    assert.equal(resolveMusePoolVideoMode('generate'), 'generate');
    assert.equal(resolveMusePoolVideoMode('edit'), 'edit');
    assert.equal(resolveMusePoolVideoMode('extend'), 'extend');
    assert.equal(resolveMusePoolVideoMode(undefined, 'video-extend'), 'extend');
    assert.equal(resolveMusePoolVideoMode(undefined, 'video-to-video'), 'edit');
    assert.equal(resolveMusePoolVideoMode(undefined, 'image-to-video'), 'generate');
  });

  it('cancels cleanly via DELETE /v1/videos/{id} across all 4 AbortSignal state permutations without leaking listeners', async () => {
    const TOKEN = 'mp-abort-token-12345';
    type AbortPhase = 'before_submit' | 'after_create_queued' | 'mid_poll' | 'during_download';
    const phases: AbortPhase[] = ['before_submit', 'after_create_queued', 'mid_poll', 'during_download'];

    for (const phase of phases) {
      let postCount = 0;
      const deleteCalls: Array<{ id: string; auth?: string }> = [];
      const controller = new AbortController();
      const jobId = `mp_abort_${phase}`;
      let pollHit = 0;

      const { baseUrl } = await startMockServer(async (req, res) => {
        const url = new URL(req.url || '/', 'http://127.0.0.1');

        if (req.method === 'POST' && url.pathname === '/v1/videos') {
          postCount += 1;
          await readRequestBody(req);
          res.writeHead(202, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ id: jobId, status: phase === 'during_download' ? 'completed' : 'queued' }));
          return;
        }

        if (req.method === 'GET' && url.pathname === `/v1/videos/${jobId}`) {
          pollHit += 1;
          if (phase === 'mid_poll') {
            setTimeout(() => controller.abort(new Error('abort-mid-poll')), 15).unref();
            req.on('close', () => {
              if (!res.writableEnded) res.end();
            });
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ id: jobId, status: 'completed' }));
          return;
        }

        if (req.method === 'GET' && url.pathname === `/v1/videos/${jobId}/content`) {
          if (phase === 'during_download') {
            res.writeHead(200, { 'Content-Type': 'video/mp4' });
            res.write(SYNTHETIC_MP4.subarray(0, 8));
            setTimeout(() => controller.abort(new Error('abort-during-download')), 15).unref();
            req.on('close', () => {
              if (!res.writableEnded) res.end();
            });
            return;
          }
          res.writeHead(200, { 'Content-Type': 'video/mp4' });
          res.end(SYNTHETIC_MP4);
          return;
        }

        if (req.method === 'DELETE' && url.pathname === `/v1/videos/${jobId}`) {
          deleteCalls.push({ id: jobId, auth: req.headers.authorization });
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ deleted: true }));
          return;
        }

        res.writeHead(404);
        res.end();
      });

      if (phase === 'before_submit') controller.abort(new Error('abort-before-submit'));

      await assert.rejects(
        () => generateLocalVideo({
          providerId: 'muse-pool', baseUrl, apiKey: TOKEN, notes: 'engine=muse-pool',
          model: 'muse-pool/muse-video-2.0', prompt: `Cancel test phase ${phase}`, pollIntervalMs: 10, signal: controller.signal,
          onProgress: (statusLine) => {
            if (phase === 'after_create_queued' && statusLine.includes('queued')) controller.abort(new Error('abort-after-create-queued'));
          },
        }),
        // An already-aborted signal is rejected with its own reason before any engine runs.
        phase === 'before_submit' ? /abort-before-submit/ : /cancelled/i,
      );

      assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
      if (phase === 'before_submit') {
        assert.equal(postCount, 0);
        assert.equal(deleteCalls.length, 0);
      } else {
        assert.equal(postCount, 1);
        assert.equal(deleteCalls.length, 1);
        assert.equal(deleteCalls[0].id, jobId);
        assert.equal(deleteCalls[0].auth, `Bearer ${TOKEN}`);
      }
      if (phase === 'after_create_queued') assert.equal(pollHit, 0);
      if (phase === 'mid_poll') assert.ok(pollHit >= 1);
    }
  });

  it('normalizes loopback hosts and fails closed on non-loopback, https, credentials, redirects, and off-origin asset URLs', async () => {
    assert.equal(normalizeMusePoolLoopbackUrl('http://localhost:8317/v1'), 'http://127.0.0.1:8317/v1');
    assert.equal(normalizeMusePoolLoopbackUrl('http://[::1]:8317/v1'), 'http://127.0.0.1:8317/v1');
    assert.equal(normalizeMusePoolLoopbackUrl('http://127.0.0.1:8317/v1'), 'http://127.0.0.1:8317/v1');
    assert.equal(
      resolveSameOriginMusePoolUrl('/v1/videos/v1/content', 'http://localhost:8317'),
      'http://127.0.0.1:8317/v1/videos/v1/content',
    );
    assert.equal(
      resolveSameOriginMusePoolUrl('http://localhost:8317/media/out.png', 'http://127.0.0.1:8317'),
      'http://127.0.0.1:8317/media/out.png',
    );

    const SECRET = 'mp-fail-closed-bearer-token-737';
    const rejectedBaseUrls = [
      'https://127.0.0.1:8317/v1',
      'http://user:pass@127.0.0.1:8317/v1',
      'http://example.com:8317/v1',
      'http://169.254.169.254/latest/meta-data',
      'http://192.168.1.42:8317/v1',
      'http://10.0.0.1:8317/v1',
      'http://127.0.0.2:8317/v1',
    ];

    for (const badUrl of rejectedBaseUrls) {
      assert.throws(() => normalizeMusePoolLoopbackUrl(badUrl), MusePoolEndpointError);
      const probeRes = await testLocalVideoConnection({
        id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true, baseUrl: badUrl, apiKey: SECRET, notes: 'engine=muse-pool',
      });
      assert.equal(probeRes.ok, false);
      assert.ok(!probeRes.message.includes(SECRET));

      await assert.rejects(
        () => generateLocalVideo({ providerId: 'muse-pool', baseUrl: badUrl, apiKey: SECRET, model: 'muse-pool/muse-video-2.0', prompt: 'blocked host' }),
        (err: unknown) => err instanceof MusePoolEndpointError && !err.message.includes(SECRET),
      );
    }

    // Two-server check: rogue off-origin / different-port URLs and 3xx redirects MUST never contact the other server
    let rogueHits = 0;
    const rogueServer = await startMockServer((_req, res) => {
      rogueHits += 1;
      res.writeHead(200, { 'Content-Type': 'video/mp4' });
      res.end(SYNTHETIC_MP4);
    });
    const rogueRoot = rogueServer.baseUrl.replace(/\/v1$/, '');

    let gatewayMode: 'video_diff_port' | 'video_external' | 'image_diff_port' | 'redirect_302' = 'video_diff_port';
    const gateway = await startMockServer(async (req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (gatewayMode === 'redirect_302') {
        res.writeHead(302, { Location: `${rogueRoot}/stolen` });
        res.end();
        return;
      }
      if (req.method === 'POST' && url.pathname === '/v1/videos') {
        await readRequestBody(req);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'mp_rogue_1', status: 'queued' }));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/v1/videos/mp_rogue_1') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        const badAsset =
          gatewayMode === 'video_diff_port'
            ? `${rogueRoot}/cdn/video.mp4`
            : 'http://evil.example.invalid/cdn/video.mp4';
        res.end(JSON.stringify({ id: 'mp_rogue_1', status: 'completed', url: badAsset }));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/v1/images/generations') {
        await readRequestBody(req);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: [{ url: `${rogueRoot}/cdn/image.png` }] }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    for (const mode of ['video_diff_port', 'video_external'] as const) {
      gatewayMode = mode;
      await assert.rejects(
        () => generateLocalVideo({ providerId: 'muse-pool', baseUrl: `http://localhost:${gateway.port}/v1`, apiKey: SECRET, model: 'muse-pool/muse-video-2.0', prompt: 'rogue url test', pollIntervalMs: 5 }),
        (err: unknown) => err instanceof MusePoolEndpointError && !err.message.includes(SECRET),
      );
    }

    gatewayMode = 'image_diff_port';
    await assert.rejects(
      () => generateLocalImage({ providerId: 'muse-pool', baseUrl: `http://localhost:${gateway.port}/v1`, apiKey: SECRET, model: 'muse-pool/muse-image-2.0', prompt: 'rogue image url test' }),
      (err: unknown) => err instanceof MusePoolEndpointError && !err.message.includes(SECRET),
    );

    gatewayMode = 'redirect_302';
    const redirectProbe = await testLocalVideoConnection({
      id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true,
      baseUrl: `http://localhost:${gateway.port}/v1`, apiKey: SECRET, notes: 'engine=muse-pool',
    });
    assert.equal(redirectProbe.ok, false);
    assert.ok(!redirectProbe.message.includes(SECRET));

    await assert.rejects(
      () => generateLocalVideo({ providerId: 'muse-pool', baseUrl: `http://localhost:${gateway.port}/v1`, apiKey: SECRET, model: 'muse-pool/muse-video-2.0', prompt: 'redirect test' }),
      (err: unknown) => {
        assert.ok(err instanceof Error);
        assert.match(err.message, /redirect/i);
        assert.ok(!err.message.includes(SECRET));
        return true;
      },
    );

    assert.equal(rogueHits, 0, 'Rogue server must never be contacted or receive Bearer token');
  });

  it('prevents Bearer token leaks across randomized malformed error bodies', async () => {
    const SECRET_TOKEN = 'mp_live_super_secret_token_9f8e7d6c5b4a';
    let currentStatus = 500;
    let currentBody = '';

    const { baseUrl } = await startMockServer((_req, res) => {
      res.writeHead(currentStatus, { 'Content-Type': 'text/plain' });
      res.end(currentBody);
    });

    const provider: ProviderConfig = {
      id: 'muse-pool',
      kind: 'local-video',
      name: 'Muse Pool',
      enabled: true,
      baseUrl,
      apiKey: SECRET_TOKEN,
      notes: 'engine=muse-pool',
    };

    const rand = makePrng(737_2026);
    const statuses = [400, 422, 429, 500, 502, 503];
    const encodedToken = encodeURIComponent(SECRET_TOKEN);
    const b64Token = Buffer.from(SECRET_TOKEN, 'utf8').toString('base64');

    for (let i = 0; i < 20; i++) {
      currentStatus = statuses[Math.floor(rand() * statuses.length)];
      const noise = String.fromCharCode(0x00, 0x07, 0x0d, 0x0a, 0x1b);
      const variants = [
        `{"error": "upstream failed with Bearer ${SECRET_TOKEN}${noise}`,
        `<html><body>token=${SECRET_TOKEN} url_token=${encodedToken} b64=${b64Token}</body>`,
        `raw crash ${noise} Authorization: Bearer ${SECRET_TOKEN} /Users/secret/path`,
        `<<<not json>>> ${SECRET_TOKEN} Key ${SECRET_TOKEN}`,
      ];
      currentBody = variants[i % variants.length];

      const testRes = await testLocalVideoConnection(provider);
      assert.equal(testRes.ok, false);
      assert.ok(!testRes.message.includes(SECRET_TOKEN));
      assert.ok(!testRes.message.includes(b64Token));

      await assert.rejects(
        () => generateLocalVideo({ providerId: 'muse-pool', baseUrl, apiKey: SECRET_TOKEN, notes: 'engine=muse-pool', model: 'muse-pool/muse-video-2.0', prompt: 'leak test', reconnectWindowMs: 0 }),
        (err: unknown) => err instanceof Error && !err.message.includes(SECRET_TOKEN) && !err.message.includes(b64Token),
      );

      await assert.rejects(
        () => generateLocalImage({ providerId: 'muse-pool', baseUrl, apiKey: SECRET_TOKEN, notes: 'engine=muse-pool', model: 'muse-pool/muse-image-2.0', prompt: 'leak test', reconnectWindowMs: 0 }),
        (err: unknown) => err instanceof Error && !err.message.includes(SECRET_TOKEN) && !err.message.includes(b64Token),
      );

      const sanitized = sanitizeMusePoolErrorDetail(currentBody, SECRET_TOKEN);
      assert.ok(!sanitized.includes(SECRET_TOKEN));
      assert.ok(!sanitized.includes(b64Token));
    }

    currentStatus = 200;
    currentBody = '{broken json';
    const badJsonResult = await testLocalVideoConnection(provider);
    assert.equal(badJsonResult.ok, false);
    assert.match(badJsonResult.message, /invalid JSON/i);
  });

  it('bypasses HTTP_PROXY and NODE_USE_ENV_PROXY=1 for Muse Spark text requests without a loopback NO_PROXY exception', async () => {
    const TOKEN = 'mp-proxy-bypass-token';
    let proxyHits = 0;
    const proxy = await startMockServer((_req, res) => {
      proxyHits += 1;
      res.writeHead(502, { 'Content-Type': 'text/plain' });
      res.end('proxy must not be called');
    });
    proxy.server.on('connect', (_req, socket) => {
      proxyHits += 1;
      socket.end('HTTP/1.1 502 Bad Gateway\r\n\r\n');
    });
    const proxyUrl = `http://127.0.0.1:${proxy.port}`;

    let directHits = 0;
    const muse = await startMockServer(async (req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.method === 'POST' && url.pathname === '/v1/chat/completions' && req.headers.authorization === `Bearer ${TOKEN}`) {
        directHits += 1;
        await readRequestBody(req);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'chat-direct-1', choices: [{ index: 0, message: { role: 'assistant', content: 'Direct loopback reply' }, finish_reason: 'stop' }] }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'opentv-muse-proxy-'));
    tempDirs.push(tmpDir);
    const configPath = path.join(tmpDir, 'config.json');

    configureCompatibleProxy({ NODE_USE_ENV_PROXY: '1', HTTP_PROXY: proxyUrl, HTTPS_PROXY: proxyUrl, NO_PROXY: '' });
    try {
      const service = new ProviderService(configPath);
      await service.upsertProvider({
        id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true,
        baseUrl: `http://localhost:${muse.port}/v1`, apiKey: TOKEN, notes: 'engine=muse-pool',
      });
      const res = await service.generateText({
        providerId: 'muse-pool', model: 'muse-pool/muse-spark', messages: [{ role: 'user', content: 'Bypass proxy test' }],
      });
      assert.equal(res.content, 'Direct loopback reply');
      const selected = await selectAgentModel(service, 'muse-pool/muse-spark', AbortSignal.timeout(5_000));
      assert.ok(selected.source.fetch, 'Muse Pool agent source must provide direct loopback fetch');
    } finally {
      configureCompatibleProxy({});
    }

    const childScript = `
      import { ProviderService } from './server/providers/store.ts';
      import { selectAgentModel } from './server/agents/pi-models.ts';
      const service = new ProviderService(process.argv[1]);
      const out = await service.generateText({ providerId: 'muse-pool', model: 'muse-pool/muse-spark', messages: [{ role: 'user', content: 'Child proxy test' }] });
      const sel = await selectAgentModel(service, 'muse-pool/muse-spark', AbortSignal.timeout(5_000));
      const base = await sel.source.baseUrl();
      const key = await sel.source.apiKey();
      const piRes = await sel.source.fetch(base + '/chat/completions', {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
        body: JSON.stringify({ model: sel.model.id, messages: [{ role: 'user', content: 'Pi proxy test' }] }),
      });
      if (!piRes.ok) throw new Error('Pi fetch failed: ' + piRes.status);
      const piJson = await piRes.json();
      console.log(JSON.stringify({ direct: out.content, pi: piJson.choices[0].message.content }));
    `;
    const { stdout } = await execFileAsync(
      process.execPath,
      ['--experimental-strip-types', '-e', childScript, configPath],
      { env: { NODE_USE_ENV_PROXY: '1', HTTP_PROXY: proxyUrl, HTTPS_PROXY: proxyUrl, NO_PROXY: '', HOME: tmpDir, USERPROFILE: tmpDir } },
    );
    const parsed = JSON.parse(stdout.trim()) as { direct: string; pi: string };
    assert.equal(parsed.direct, 'Direct loopback reply');
    assert.equal(parsed.pi, 'Direct loopback reply');
    assert.equal(directHits, 3);
    assert.equal(proxyHits, 0, 'Spy proxy must receive zero requests from Muse Spark');
  });
});
