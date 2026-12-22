import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, describe, it } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { loopbackFetch } from '../server/loopback-fetch.ts';
import { generateLocalImage, generateLocalVideo } from '../server/providers/local-video.ts';
import { createRequestSignal } from '../server/providers/muse-pool-media.ts';
import { isMusePoolJobWaiting } from '../server/providers/muse-pool-queue.ts';
import {
  classifyMusePoolTransportError,
  MUSE_POOL_RECONNECT_PROGRESS,
  musePoolImageUnreachableMessage,
  musePoolJobLostMessage,
  musePoolJobStoppedMessage,
  musePoolPollUnreachableMessage,
  musePoolReconnectDelayMs,
  musePoolResubmitLimitMessage,
  musePoolSubmitUncertainMessage,
  musePoolSubmitUnreachableMessage,
} from '../server/providers/muse-pool-reconnect.ts';
import { formatUserError } from '../web/src/utils/errorDisplay.ts';

// A fake Muse Accounts gateway that can quit, come back on the same port, and
// forget its in-memory jobs the way the real app does on restart. No real
// account, upstream service or quota is involved.

const SYNTHETIC_MP4 = Buffer.from([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);
const SYNTHETIC_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

const FAST = { reconnectBaseDelayMs: 5, reconnectMaxDelayMs: 20, pollIntervalMs: 5 };
const VIDEO_MODEL = 'muse-pool/muse-video-2.0';

interface FakeJob {
  id: string;
  status: string;
  progress: number;
  polls: number;
  error?: { code: string; message: string };
}

type PostHook = (body: Record<string, unknown>, req: http.IncomingMessage, res: http.ServerResponse) => boolean;
type PollHook = (job: FakeJob) => void;

function makePrng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1_664_525) + 1_013_904_223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

class FakeGateway {
  port = 0;
  server: http.Server | null = null;
  jobs = new Map<string, FakeJob>();
  /** Every POST /v1/videos body that reached the gateway. */
  posts: Array<Record<string, unknown>> = [];
  /** Jobs actually started: the only thing that would use quota. */
  accepted: string[] = [];
  imagePosts = 0;
  /** Job ids named by DELETE /v1/videos/:id. */
  deletes: string[] = [];
  pollsToComplete = 3;
  onPost: PostHook | null = null;
  onPoll: PollHook | null = null;
  /** Polls for which a job stays in the gateway queue instead of rendering. */
  queuedPolls = 0;
  onImage: ((res: http.ServerResponse) => boolean) | null = null;

  createJob(id: string): FakeJob {
    const job: FakeJob = { id, status: 'queued', progress: 0, polls: 0 };
    this.jobs.set(id, job);
    this.accepted.push(id);
    return job;
  }

  private handle = async (req: http.IncomingMessage, res: http.ServerResponse) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (req.method === 'POST' && url.pathname === '/v1/videos') {
      const body = JSON.parse(await readBody(req)) as Record<string, unknown>;
      this.posts.push(body);
      if (this.onPost?.(body, req, res)) return;
      const id = typeof body.job_id === 'string' ? body.job_id : `musejob_${this.posts.length}`;
      const job = this.jobs.get(id) ?? this.createJob(id);
      res.writeHead(202, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: job.id, status: job.status, progress: job.progress }));
      return;
    }
    const content = /^\/v1\/videos\/([^/]+)\/content$/.exec(url.pathname);
    if (req.method === 'GET' && content) {
      const job = this.jobs.get(content[1]);
      if (!job || job.status !== 'completed') {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { 'Content-Type': 'video/mp4' });
      res.end(SYNTHETIC_MP4);
      return;
    }
    const poll = /^\/v1\/videos\/([^/]+)$/.exec(url.pathname);
    if (req.method === 'DELETE' && poll) {
      this.deletes.push(poll[1]);
      const job = this.jobs.get(poll[1]);
      if (job) job.status = 'cancelled';
      res.writeHead(job ? 200 : 404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(job ? { id: job.id, status: job.status } : { error: { code: 'NOT_FOUND' } }));
      return;
    }
    if (req.method === 'GET' && poll) {
      const job = this.jobs.get(poll[1]);
      if (!job) {
        res.writeHead(404, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { code: 'NOT_FOUND', message: 'Video job not found' } }));
        return;
      }
      job.polls += 1;
      this.onPoll?.(job);
      if (job.status !== 'completed' && job.status !== 'failed' && job.status !== 'cancelled') {
        if (job.polls <= this.queuedPolls) {
          // First waiting for a media slot, then holding one without an account.
          job.status = job.polls * 2 <= this.queuedPolls ? 'queued' : 'in_progress';
          job.progress = job.status === 'queued' ? 0 : 5;
        } else {
          job.status = job.polls >= this.pollsToComplete ? 'completed' : 'in_progress';
          job.progress = job.status === 'completed' ? 100 : Math.min(99, job.polls * 20);
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ id: job.id, status: job.status, progress: job.progress, ...(job.error ? { error: job.error } : {}) }));
      return;
    }
    if (req.method === 'POST' && url.pathname === '/v1/images/generations') {
      await readBody(req);
      this.imagePosts += 1;
      if (this.onImage?.(res)) return;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ data: [{ b64_json: SYNTHETIC_PNG.toString('base64') }] }));
      return;
    }
    res.writeHead(404);
    res.end();
  };

  async start(): Promise<void> {
    const server = http.createServer((req, res) => {
      void this.handle(req, res).catch(() => {
        if (!res.headersSent) res.writeHead(500);
        res.end();
      });
    });
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(this.port, '127.0.0.1', () => resolve());
    });
    this.port = (server.address() as AddressInfo).port;
    this.server = server;
  }

  /** Quit: close the listener and every open connection. */
  async stop(): Promise<void> {
    const server = this.server;
    this.server = null;
    if (!server) return;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }

  /** Quit and come back after `downMs`; a real restart forgets in-memory jobs. */
  async restart(downMs: number, { keepJobs }: { keepJobs: boolean }): Promise<void> {
    await this.stop();
    if (!keepJobs) this.jobs.clear();
    await sleep(downMs);
    await this.start();
  }

  get baseUrl(): string {
    return `http://127.0.0.1:${this.port}/v1`;
  }
}

const gateways: FakeGateway[] = [];

async function newGateway(): Promise<FakeGateway> {
  const gw = new FakeGateway();
  gateways.push(gw);
  await gw.start();
  return gw;
}

function video(gw: FakeGateway, extra: Partial<Parameters<typeof generateLocalVideo>[0]> = {}) {
  return generateLocalVideo({
    providerId: 'muse-pool',
    baseUrl: gw.baseUrl,
    model: VIDEO_MODEL,
    prompt: 'synthetic reconnect test',
    reconnectWindowMs: 2_000,
    ...FAST,
    ...extra,
  });
}

function messageOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

after(async () => {
  for (const gw of gateways) await gw.stop();
});

describe('Muse Pool reconnect: submit', () => {
  it('waits for a gateway that is not up yet and sends the job once it is', async () => {
    const gw = await newGateway();
    await gw.stop();
    const progress: string[] = [];
    const run = video(gw, { onProgress: (line) => { progress.push(line); } });
    await sleep(80);
    await gw.start();
    const res = await run;
    assert.deepEqual(res.outputs[0].buffer, SYNTHETIC_MP4);
    assert.equal(gw.accepted.length, 1);
    assert.equal(gw.posts.length, 1);
    assert.ok(progress.includes(MUSE_POOL_RECONNECT_PROGRESS));
    assert.match(String(gw.posts[0].job_id), /^otvjob_[0-9a-f]{24}$/);
  });

  it('retries a 503 from a paused or starting pool, which never creates a job', async () => {
    const gw = await newGateway();
    let refusals = 2;
    gw.onPost = (_body, _req, res) => {
      if (refusals <= 0) return false;
      refusals -= 1;
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: { code: 'CLOUD_RUNTIME_INVALIDATED', message: 'Muse workspace runtime is not ready' } }));
      return true;
    };
    const res = await video(gw);
    assert.equal(res.outputs.length, 1);
    assert.equal(gw.posts.length, 3);
    assert.equal(gw.accepted.length, 1);
    assert.equal(new Set(gw.posts.map((p) => p.job_id)).size, 1, 'every resend carries the same job_id');
  });

  it('gives up with a clear message when the gateway stays down past the window', async () => {
    const gw = await newGateway();
    await gw.stop();
    const started = Date.now();
    await assert.rejects(video(gw, { reconnectWindowMs: 150 }), (err) => messageOf(err) === musePoolSubmitUnreachableMessage(150));
    assert.ok(Date.now() - started < 1_500);
    assert.equal(gw.posts.length, 0);
  });

  it('resumes a job the gateway accepted before the connection dropped, without sending it again', async () => {
    const gw = await newGateway();
    gw.onPost = (body, req) => {
      gw.createJob(String(body.job_id));
      req.socket.destroy();
      return true;
    };
    const res = await video(gw);
    assert.equal(res.outputs.length, 1);
    assert.equal(gw.posts.length, 1);
    assert.equal(gw.accepted.length, 1);
  });

  it('does not resend when the connection dropped and the gateway has no record of the job', async () => {
    const gw = await newGateway();
    gw.onPost = (_body, req) => {
      req.socket.destroy();
      return true;
    };
    await assert.rejects(video(gw), (err) => messageOf(err) === musePoolSubmitUncertainMessage());
    assert.equal(gw.posts.length, 1);
    assert.equal(gw.accepted.length, 0);
  });
});

describe('Muse Pool reconnect: poll', () => {
  it('keeps polling the same job when the gateway comes back with it', async () => {
    const gw = await newGateway();
    gw.pollsToComplete = 4;
    let bounced = false;
    gw.onPoll = (job) => {
      if (job.polls === 1 && !bounced) {
        bounced = true;
        void gw.restart(120, { keepJobs: true });
      }
    };
    const progress: string[] = [];
    const res = await video(gw, { onProgress: (line) => { progress.push(line); } });
    assert.deepEqual(res.outputs[0].buffer, SYNTHETIC_MP4);
    assert.equal(gw.accepted.length, 1);
    assert.equal(gw.posts.length, 1);
    assert.ok(progress.includes(MUSE_POOL_RECONNECT_PROGRESS));
  });

  it('reports a job lost in a restart instead of sending it again', async () => {
    const gw = await newGateway();
    gw.pollsToComplete = 50;
    let jobId = '';
    gw.onPoll = (job) => {
      if (job.polls === 2) {
        jobId = job.id;
        void gw.restart(60, { keepJobs: false });
      }
    };
    await assert.rejects(video(gw), (err) => messageOf(err) === musePoolJobLostMessage(jobId));
    assert.equal(gw.posts.length, 1);
    assert.equal(gw.accepted.length, 1);
  });

  it('gives up after the window when the gateway never returns', async () => {
    const gw = await newGateway();
    gw.pollsToComplete = 50;
    let jobId = '';
    gw.onPoll = (job) => {
      if (job.polls === 1) {
        jobId = job.id;
        void gw.stop();
      }
    };
    await assert.rejects(
      video(gw, { reconnectWindowMs: 150 }),
      (err) => messageOf(err) === musePoolPollUnreachableMessage(jobId, 150),
    );
    assert.equal(gw.posts.length, 1);
  });

  it('explains a job the gateway cancelled when it stopped', async () => {
    const gw = await newGateway();
    gw.pollsToComplete = 50;
    gw.onPoll = (job) => {
      if (job.polls === 2) job.status = 'cancelled';
    };
    await assert.rejects(video(gw), (err) => messageOf(err).startsWith('Muse Accounts stopped video job otvjob_'));
    assert.equal(gw.posts.length, 1);
  });

  it('sends again once when the gateway says the job never reached the service', async () => {
    const gw = await newGateway();
    gw.onPoll = (job) => {
      if (gw.accepted.length === 1 && job.polls === 1) {
        job.status = 'failed';
        job.error = { code: 'INTERRUPTED_BEFORE_SUBMIT', message: 'Process restarted before submission' };
      }
    };
    const res = await video(gw);
    assert.equal(res.outputs.length, 1);
    assert.equal(gw.accepted.length, 2);
    assert.equal(gw.accepted[1], `${gw.accepted[0]}_r1`);
  });

  it('stops after one automatic resend', async () => {
    const gw = await newGateway();
    gw.onPoll = (job) => {
      job.status = 'failed';
      job.error = { code: 'INTERRUPTED_BEFORE_SUBMIT', message: 'Process restarted before submission' };
    };
    await assert.rejects(video(gw), (err) => /could not start video job .*_r1 again/.test(messageOf(err)));
    assert.equal(gw.accepted.length, 2);
  });

  it('never resends a job that failed after reaching the service', async () => {
    const gw = await newGateway();
    gw.onPoll = (job) => {
      job.status = 'failed';
      job.error = { code: 'REMOTE_JOB_ORPHANED_ON_RESTART', message: 'remote job is orphaned' };
    };
    await assert.rejects(video(gw), /failed: .*REMOTE_JOB_ORPHANED_ON_RESTART/);
    assert.equal(gw.accepted.length, 1);
  });

  it('cancels the replacement job when the user stops during its submission', async () => {
    const gw = await newGateway();
    gw.onPoll = (job) => {
      if (gw.accepted.length === 1 && job.polls === 1) {
        job.status = 'failed';
        job.error = { code: 'INTERRUPTED_BEFORE_SUBMIT', message: 'Process restarted before submission' };
      }
    };
    const controller = new AbortController();
    // Accept the replacement, then hold its response until the user cancels.
    gw.onPost = (body) => {
      if (gw.posts.length < 2) return false;
      gw.createJob(String(body.job_id));
      controller.abort();
      return true;
    };
    await assert.rejects(video(gw, { signal: controller.signal }), /cancelled/);
    assert.equal(gw.accepted.length, 2);
    assert.deepEqual(gw.deletes, [gw.accepted[1]]);
    assert.equal(gw.jobs.get(gw.accepted[1])?.status, 'cancelled');
  });

  it('cancels promptly while waiting for the gateway and leaves no abort listeners', async () => {
    const gw = await newGateway();
    gw.pollsToComplete = 50;
    gw.onPoll = (job) => {
      if (job.polls === 1) void gw.stop();
    };
    const controller = new AbortController();
    const run = video(gw, { signal: controller.signal, reconnectWindowMs: 60_000 });
    await sleep(100);
    const started = Date.now();
    controller.abort();
    await assert.rejects(run, /cancelled/);
    assert.ok(Date.now() - started < 500);
    assert.equal(getEventListeners(controller.signal, 'abort').length, 0);
  });
});

describe('Muse Pool reconnect: image', () => {
  it('sends the image request once the gateway is up', async () => {
    const gw = await newGateway();
    await gw.stop();
    const run = generateLocalImage({
      providerId: 'muse-pool', baseUrl: gw.baseUrl, model: 'muse-pool/muse-image-2.0', prompt: 'synthetic', reconnectWindowMs: 2_000, ...FAST,
    });
    await sleep(60);
    await gw.start();
    const res = await run;
    assert.equal(res.outputs.length, 1);
    assert.equal(gw.imagePosts, 1);
  });

  it('fails without resending when the connection drops mid-request', async () => {
    const gw = await newGateway();
    gw.onImage = (res) => {
      res.socket?.destroy();
      return true;
    };
    await assert.rejects(generateLocalImage({
      providerId: 'muse-pool', baseUrl: gw.baseUrl, model: 'muse-pool/muse-image-2.0', prompt: 'synthetic', reconnectWindowMs: 2_000, ...FAST,
    }));
    assert.equal(gw.imagePosts, 1);
  });

  it('gives up after the window', async () => {
    const gw = await newGateway();
    await gw.stop();
    await assert.rejects(
      generateLocalImage({ providerId: 'muse-pool', baseUrl: gw.baseUrl, model: 'muse-pool/muse-image-2.0', prompt: 'x', reconnectWindowMs: 100, ...FAST }),
      (err) => messageOf(err) === musePoolImageUnreachableMessage(100),
    );
  });
});

describe('Muse Pool reconnect: properties', () => {
  it('keeps every backoff delay within [ceiling / 2, ceiling] and under the cap', () => {
    const rand = makePrng(20261221);
    for (let i = 0; i < 2_000; i++) {
      const attempt = Math.floor(rand() * 40);
      const base = 1 + Math.floor(rand() * 2_000);
      const max = base + Math.floor(rand() * 30_000);
      const ceiling = Math.min(max, base * 2 ** attempt);
      const d = musePoolReconnectDelayMs(attempt, rand, base, max);
      assert.ok(d >= Math.floor(ceiling / 2) && d <= Math.ceil(ceiling), `attempt ${attempt}: ${d} vs ${ceiling}`);
      assert.ok(d <= max);
    }
    assert.equal(musePoolReconnectDelayMs(0, () => 0, 1_000, 15_000), 500);
    assert.equal(musePoolReconnectDelayMs(10, () => 0.999_999, 1_000, 15_000), 15_000);
  });

  it('treats a stalled request timed out by the transport as dropped, not as a cancel', async () => {
    const stalled = http.createServer(() => undefined);
    await new Promise<void>((resolve) => stalled.listen(0, '127.0.0.1', () => resolve()));
    const url = `http://127.0.0.1:${(stalled.address() as AddressInfo).port}/v1/videos/x`;
    try {
      const timed = createRequestSignal(undefined, 30);
      const timeoutErr = await loopbackFetch(url, { method: 'GET', signal: timed.signal }).then(() => null, (err: unknown) => err);
      timed.cleanup();
      assert.ok(timeoutErr instanceof Error && (timeoutErr as { code?: string }).code === 'ABORT_ERR', 'transport wraps the timeout');
      assert.equal(classifyMusePoolTransportError(timeoutErr), 'dropped');

      const user = new AbortController();
      const cancelled = createRequestSignal(user.signal, 60_000);
      const pending = loopbackFetch(url, { method: 'GET', signal: cancelled.signal }).then(() => null, (err: unknown) => err);
      user.abort();
      const cancelErr = await pending;
      cancelled.cleanup();
      assert.ok(cancelErr instanceof Error);
      assert.equal(classifyMusePoolTransportError(cancelErr), null);
    } finally {
      stalled.closeAllConnections();
      await new Promise<void>((resolve) => stalled.close(() => resolve()));
    }
  });

  it('classifies transport errors by whether the gateway could have seen the request', () => {
    const coded = (code: string) => Object.assign(new Error(code), { code });
    assert.equal(classifyMusePoolTransportError(coded('ECONNREFUSED')), 'refused');
    assert.equal(classifyMusePoolTransportError(new Error('fetch failed', { cause: coded('ECONNREFUSED') })), 'refused');
    for (const code of ['ECONNRESET', 'EPIPE', 'ECONNABORTED', 'ETIMEDOUT']) {
      assert.equal(classifyMusePoolTransportError(coded(code)), 'dropped', code);
    }
    assert.equal(classifyMusePoolTransportError(new DOMException('Request timed out', 'TimeoutError')), 'dropped');
    assert.equal(classifyMusePoolTransportError(Object.assign(new Error('socket hang up'), { code: 'ECONNRESET' })), 'dropped');
    assert.equal(classifyMusePoolTransportError(new Error('Invalid Studio loopback address')), null);
    assert.equal(classifyMusePoolTransportError(coded('ENOENT')), null);
  });

  it('starts at most one job per run unless the gateway proves the first never left, across random fault orders', async () => {
    const faults = ['ok', 'ok', '503', 'drop-before-accept', 'drop-after-accept', 'bounce-keep', 'restart-lose', 'interrupt', 'cancel'] as const;
    const known = (jobIds: string[], msg: string) =>
      msg === musePoolSubmitUncertainMessage() ||
      msg === musePoolSubmitUnreachableMessage(400) ||
      jobIds.some((id) =>
        msg === musePoolJobLostMessage(id) ||
        msg === musePoolJobStoppedMessage(id) ||
        msg === musePoolPollUnreachableMessage(id, 400) ||
        msg === musePoolResubmitLimitMessage(id));

    for (let seed = 1; seed <= 40; seed++) {
      const rand = makePrng(seed * 7_919);
      const gw = await newGateway();
      gw.pollsToComplete = 3;
      let interruptsServed = 0;
      const pick = () => faults[Math.floor(rand() * faults.length)];
      gw.onPost = (body, req, res) => {
        const fault = pick();
        if (fault === '503') {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end('{"error":{"code":"POOL_PAUSED"}}');
          return true;
        }
        if (fault === 'drop-before-accept') {
          req.socket.destroy();
          return true;
        }
        if (fault === 'drop-after-accept') {
          if (!gw.jobs.has(String(body.job_id))) gw.createJob(String(body.job_id));
          req.socket.destroy();
          return true;
        }
        return false;
      };
      gw.onPoll = (job) => {
        if (job.status !== 'queued' && job.status !== 'in_progress') return;
        const fault = pick();
        if (fault === 'bounce-keep') void gw.restart(20 + Math.floor(rand() * 40), { keepJobs: true });
        else if (fault === 'restart-lose') void gw.restart(20 + Math.floor(rand() * 40), { keepJobs: false });
        else if (fault === 'interrupt') {
          interruptsServed += 1;
          job.status = 'failed';
          job.error = { code: 'INTERRUPTED_BEFORE_SUBMIT', message: 'restarted before submission' };
        } else if (fault === 'cancel') job.status = 'cancelled';
      };

      const outcome = await video(gw, { reconnectWindowMs: 400 }).then(
        (res) => ({ ok: true as const, res }),
        (err: unknown) => ({ ok: false as const, msg: messageOf(err) }),
      );
      assert.ok(gw.accepted.length <= 1 + Math.min(1, interruptsServed), `seed ${seed}: ${gw.accepted.length} jobs`);
      assert.ok(gw.accepted.length <= 2, `seed ${seed}`);
      if (outcome.ok) assert.deepEqual(outcome.res.outputs[0].buffer, SYNTHETIC_MP4);
      else assert.ok(known(gw.accepted, outcome.msg), `seed ${seed}: unexpected error ${outcome.msg}`);
      gw.onPost = null;
      gw.onPoll = null;
      await gw.stop();
    }
  });

  it('shows the recovery messages to the user as written', () => {
    const messages = [
      musePoolSubmitUnreachableMessage(600_000),
      musePoolImageUnreachableMessage(600_000),
      musePoolPollUnreachableMessage('otvjob_0123456789abcdef01234567_r1', 600_000),
      musePoolJobLostMessage('otvjob_0123456789abcdef01234567'),
      musePoolJobStoppedMessage('otvjob_0123456789abcdef01234567_r1'),
      musePoolSubmitUncertainMessage(),
      musePoolResubmitLimitMessage('otvjob_0123456789abcdef01234567_r1'),
    ];
    for (const message of messages) {
      assert.equal(formatUserError(message, 'en-US', { context: 'node' }), message);
      assert.doesNotMatch(message, /\u2014/);
      // sanitizeMusePoolErrorDetail cuts provider errors at 240 characters.
      assert.ok(message.length <= 240, message);
    }
  });
});

describe('Muse Pool gateway queue', () => {
  it('does not spend the render budget while the job waits for a slot or an account', async () => {
    const gw = await newGateway();
    gw.queuedPolls = 60;
    gw.pollsToComplete = 62;
    const started = Date.now();
    const res = await video(gw, { timeoutMs: 150 });
    assert.ok(Date.now() - started > 150, 'the queue wait must outlast the render budget');
    assert.deepEqual(res.outputs[0].buffer, SYNTHETIC_MP4);
    assert.equal(gw.posts.length, 1);
  });

  it('still times out a job that renders too long or never leaves the queue', async () => {
    const rendering = await newGateway();
    rendering.pollsToComplete = Number.POSITIVE_INFINITY;
    const stuck = await newGateway();
    stuck.queuedPolls = Number.POSITIVE_INFINITY;
    await Promise.all([
      assert.rejects(video(rendering, { timeoutMs: 60 }), /timed out/),
      assert.rejects(video(stuck, { timeoutMs: 60, queueTimeoutMs: 60 }), /timed out/),
    ]);
  });

  it('counts a job as waiting until it starts uploading', () => {
    for (const [status, progress, waiting] of [
      ['queued', 0, true], ['in_progress', 5, true], ['in_progress', 10, false], ['in_progress', 30, false],
      ['completed', 100, false], ['failed', 0, false],
    ] as const) assert.equal(isMusePoolJobWaiting({ status, progress }), waiting, `${status} ${progress}`);
  });
});
