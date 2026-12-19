import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, describe, it } from 'node:test';
import { generateLocalImage, generateLocalVideo } from '../server/providers/local-video.ts';
import { MUSE_POOL_REQUEST_ID_RE } from '../server/providers/muse-pool.ts';
import { buildMusePoolHeaders, resolveMusePoolRequestId } from '../server/providers/muse-pool-media.ts';

const SYNTHETIC_MP4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
const SYNTHETIC_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

function makePrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

type Seen = { method: string; path: string; requestId: string | undefined };

describe('Muse Pool X-Request-Id', () => {
  const servers: http.Server[] = [];

  async function startGateway(
    handler: (req: http.IncomingMessage, res: http.ServerResponse, path: string) => void,
  ): Promise<{ baseUrl: string; seen: Seen[] }> {
    const seen: Seen[] = [];
    const server = http.createServer((req, res) => {
      const path = new URL(req.url || '/', 'http://127.0.0.1').pathname;
      const header = req.headers['x-request-id'];
      seen.push({ method: req.method || '', path, requestId: Array.isArray(header) ? header.join(',') : header });
      req.resume();
      req.on('end', () => handler(req, res, path));
    });
    servers.push(server);
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    return { baseUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`, seen };
  }

  function json(res: http.ServerResponse, status: number, body: unknown): void {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  }

  after(async () => {
    for (const s of servers) {
      s.closeAllConnections?.();
      await new Promise<void>((resolve) => s.close(() => resolve()));
    }
  });

  it('keeps a valid caller id and replaces anything else with a generated valid id', () => {
    const rand = makePrng(0x5eed);
    const alphabet = 'Aa0._:-/ \r\n\t"<>{}é?';
    const generated = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const len = Math.floor(rand() * 140);
      let candidate = '';
      for (let j = 0; j < len; j++) candidate += alphabet[Math.floor(rand() * alphabet.length)];
      if (rand() < 0.2) candidate = ` ${candidate} `;
      const out = resolveMusePoolRequestId(candidate);
      assert.match(out, MUSE_POOL_REQUEST_ID_RE);
      if (MUSE_POOL_REQUEST_ID_RE.test(candidate.trim())) {
        assert.equal(out, candidate.trim());
      } else {
        assert.match(out, /^opentv_[0-9a-f]{32}$/);
        assert.equal(generated.has(out), false, 'generated ids are unique');
        generated.add(out);
      }
    }
    for (const junk of [undefined, null, 42, {}, ['a'], '', 'x'.repeat(129)]) {
      assert.match(resolveMusePoolRequestId(junk), /^opentv_[0-9a-f]{32}$/);
    }
    assert.equal(resolveMusePoolRequestId('x'.repeat(128)), 'x'.repeat(128));
  });

  it('never puts an invalid id on the wire', () => {
    assert.equal(buildMusePoolHeaders('k', {}, 'ok-1')['X-Request-Id'], 'ok-1');
    for (const bad of ['', 'a\r\nX-Evil: 1', 'a b', 'x'.repeat(129)]) {
      assert.equal('X-Request-Id' in buildMusePoolHeaders('k', {}, bad), false, JSON.stringify(bad));
    }
    assert.equal('X-Request-Id' in buildMusePoolHeaders('k'), false);
  });

  it('sends one id on create, poll and download of a video job, and a new id per generation', async () => {
    let polls = 0;
    const { baseUrl, seen } = await startGateway((req, res, path) => {
      if (req.method === 'POST' && path === '/v1/videos') return json(res, 202, { id: 'job_1', status: 'queued' });
      if (path === '/v1/videos/job_1') {
        polls += 1;
        return json(res, 200, { id: 'job_1', status: polls < 2 ? 'running' : 'completed' });
      }
      if (path === '/v1/videos/job_1/content') {
        res.writeHead(200, { 'Content-Type': 'video/mp4' });
        return res.end(SYNTHETIC_MP4);
      }
      json(res, 404, {});
    });
    const base = { providerId: 'muse-pool', baseUrl, model: 'muse-pool/muse-video-2.0', prompt: 'rain', pollIntervalMs: 5 };

    await generateLocalVideo(base);
    const first = seen.splice(0);
    assert.deepEqual(first.map((s) => `${s.method} ${s.path}`), [
      'POST /v1/videos', 'GET /v1/videos/job_1', 'GET /v1/videos/job_1', 'GET /v1/videos/job_1/content',
    ]);
    const id = first[0].requestId;
    assert.match(id ?? '', /^opentv_[0-9a-f]{32}$/);
    assert.ok(first.every((s) => s.requestId === id), 'every call of one generation shares the id');

    polls = 0;
    await generateLocalVideo(base);
    const second = seen.splice(0);
    assert.notEqual(second[0].requestId, id, 'a new generation gets a new id');

    polls = 0;
    await generateLocalVideo({ ...base, requestId: 'task:42' });
    assert.ok(seen.splice(0).every((s) => s.requestId === 'task:42'), 'a valid caller id is forwarded as is');
  });

  it('sends the id on remote cancel and names it in gateway errors', async () => {
    const { baseUrl, seen } = await startGateway((req, res, path) => {
      if (req.method === 'POST' && path === '/v1/videos') return json(res, 202, { id: 'job_c', status: 'queued' });
      if (req.method === 'GET' && path === '/v1/videos/job_c') return json(res, 200, { id: 'job_c', status: 'running' });
      if (req.method === 'DELETE') return json(res, 200, { id: 'job_c', status: 'cancelled' });
      if (path === '/v1/images/generations') return json(res, 503, { error: { message: 'busy', request_id: 'img:7' } });
      json(res, 404, {});
    });

    const controller = new AbortController();
    const run = generateLocalVideo({
      providerId: 'muse-pool', baseUrl, model: 'muse-pool/muse-video-2.0', prompt: 'p',
      pollIntervalMs: 5, requestId: 'vid:9', signal: controller.signal,
      onProgress: () => { if (seen.some((s) => s.method === 'GET')) controller.abort(); },
    });
    await assert.rejects(run, /cancelled/);
    await new Promise((resolve) => setTimeout(resolve, 20));
    const cancel = seen.find((s) => s.method === 'DELETE');
    assert.equal(cancel?.requestId, 'vid:9');

    await assert.rejects(
      generateLocalImage({ providerId: 'muse-pool', baseUrl, model: 'muse-pool/muse-image', prompt: 'p', referenceImages: [SYNTHETIC_PNG], requestId: 'img:7' }),
      (err: Error) => {
        assert.match(err.message, /\(HTTP 503, request img:7\)/);
        return true;
      },
    );
    assert.equal(seen.at(-1)?.requestId, 'img:7');
  });
});
