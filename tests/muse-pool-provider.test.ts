import assert from 'node:assert/strict';
import { getEventListeners } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import type { ProviderConfig } from '../shared/types.ts';
import { modelMatchesMediaMode } from '../shared/model-capabilities.ts';
import { selectAgentModel } from '../server/agents/pi-models.ts';
import { currentTextTarget } from '../server/agents/text-target.ts';
import {
  detectLocalVideoEngine,
  generateLocalImage,
  generateLocalVideo,
  listLocalVideoModels,
  testLocalVideoConnection,
} from '../server/providers/local-video.ts';
import {
  MUSE_POOL_ASPECT_RATIOS,
  MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS,
  MusePoolEndpointError,
  generateViaMusePoolImage,
} from '../server/providers/muse-pool.ts';
import { ProviderService } from '../server/providers/store.ts';
import { DEFAULT_SKILLS_DIR, validateRepositorySkillCatalog } from '../scripts/skills-catalog.ts';

const SYNTHETIC_MP4 = Buffer.from([
  0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70,
  0x69, 0x73, 0x6f, 0x6d, 0x00, 0x00, 0x02, 0x00,
  0x69, 0x73, 0x6f, 0x6d, 0x6d, 0x70, 0x34, 0x31,
]);

const SYNTHETIC_PNG = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
  0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4,
  0x89,
]);

function readRequestBody(req: http.IncomingMessage): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

describe('Muse Pool Local Provider & Cinematic Video Master Skill Suite', () => {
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

  async function makeTempDir(prefix: string): Promise<string> {
    const dir = await mkdtemp(path.join(os.tmpdir(), prefix));
    tempDirs.push(dir);
    return dir;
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

  it('detects muse-pool engine and lists the 3 $0 Muse Pool models with full capabilities', () => {
    assert.equal(detectLocalVideoEngine({ baseUrl: 'http://127.0.0.1:8317/v1', notes: 'engine=muse-pool' }), 'muse-pool');
    assert.equal(detectLocalVideoEngine({ id: 'muse-pool', baseUrl: 'http://127.0.0.1:8317/v1' }), 'muse-pool');
    assert.equal(detectLocalVideoEngine({ baseUrl: 'http://127.0.0.1:8317/v1', notes: 'provider=muse-pool' }), 'muse-pool');
    assert.equal(detectLocalVideoEngine({ baseUrl: 'http://127.0.0.1:8317/v1', notes: 'Muse-Pool local gateway' }), 'muse-pool');
    assert.equal(detectLocalVideoEngine({ baseUrl: 'http://127.0.0.1:30000/v1', notes: 'engine=sglang; not muse-pool' }), 'sglang');

    const provider: ProviderConfig = {
      id: 'muse-pool',
      kind: 'local-video',
      name: 'Muse Pool',
      enabled: true,
      baseUrl: 'http://127.0.0.1:8317/v1',
      notes: 'engine=muse-pool',
    };
    const models = listLocalVideoModels(provider);
    assert.equal(models.length, 3);

    const videoModel = models.find((m) => m.id === 'muse-pool/muse-video-2.0');
    const imageModel = models.find((m) => m.id === 'muse-pool/muse-image-2.0');
    const textModel = models.find((m) => m.id === 'muse-pool/muse-spark');

    assert.ok(videoModel);
    assert.equal(videoModel.modality, 'video');
    assert.equal(videoModel.priceUsd, 0);
    assert.equal(videoModel.supportsAudioOutput, true);
    assert.equal(videoModel.supportsReferenceImages, true);
    assert.deepEqual(videoModel.supportedModes, ['text-to-video', 'image-to-video', 'first-last-frame', 'reference-to-video', 'video-extend']);
    assert.equal(modelMatchesMediaMode(videoModel, 'video', 'video-extend'), true);
    assert.deepEqual(videoModel.capabilities?.aspectRatios, [...MUSE_POOL_ASPECT_RATIOS]);
    assert.equal(Math.min(...(videoModel.capabilities?.durations ?? [])), 4);
    assert.equal(Math.max(...(videoModel.capabilities?.durations ?? [])), 30);

    assert.ok(imageModel);
    assert.equal(imageModel.modality, 'image');
    assert.equal(imageModel.priceUsd, 0);
    assert.equal(imageModel.supportsReferenceImages, true);
    assert.deepEqual(imageModel.supportedModes, ['text-to-image', 'image-to-image', 'multi_ref_i2i']);

    assert.ok(textModel);
    assert.equal(textModel.modality, 'text');
    assert.equal(textModel.priceUsd, 0);
  });

  it('submits POST /v1/videos with full payload, normalizes localhost to 127.0.0.1, polls, and downloads MP4', async () => {
    const TOKEN = 'mp-secret-video-token-98765';
    const capturedPayloads: Array<Record<string, unknown>> = [];
    const authHeadersSeen: string[] = [];
    let pollCalls = 0;

    const { port } = await startMockServer(async (req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      authHeadersSeen.push(req.headers.authorization || '');
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/v1/videos') {
        const body = JSON.parse((await readRequestBody(req)).toString('utf8')) as Record<string, unknown>;
        capturedPayloads.push(body);
        pollCalls = 0;
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'mp_vid_42', status: 'queued', progress: 0 }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/v1/videos/mp_vid_42') {
        pollCalls += 1;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(pollCalls === 1 ? { id: 'mp_vid_42', status: 'running', progress: 45 } : { id: 'mp_vid_42', status: 'completed', progress: 100 }));
        return;
      }

      if (req.method === 'GET' && url.pathname === '/v1/videos/mp_vid_42/content') {
        res.writeHead(200, { 'Content-Type': 'video/mp4' });
        res.end(SYNTHETIC_MP4);
        return;
      }

      res.writeHead(404);
      res.end();
    });

    const controller = new AbortController();
    const progressLog: string[] = [];
    const res = await generateLocalVideo({
      providerId: 'muse-pool',
      baseUrl: `http://localhost:${port}/v1`,
      apiKey: TOKEN,
      model: 'muse-pool/muse-video-2.0',
      prompt: 'Tracking shot through a neon alley in heavy rain',
      image: SYNTHETIC_PNG,
      lastImage: SYNTHETIC_PNG,
      referenceImages: [SYNTHETIC_PNG, SYNTHETIC_PNG],
      referenceVideos: [SYNTHETIC_MP4, 'https://cdn.example.invalid/ref-clip.mp4'],
      videoMode: 'extend',
      duration: 99,
      aspectRatio: '21:9',
      resolution: '720p',
      seed: 1337,
      pollIntervalMs: 10,
      signal: controller.signal,
      onProgress: (line) => {
        progressLog.push(line);
      },
    });

    assert.equal(res.predictionId, 'mp_vid_42');
    assert.equal(res.outputs.length, 1);
    assert.equal(res.outputs[0].mimeType, 'video/mp4');
    assert.deepEqual(res.outputs[0].buffer, SYNTHETIC_MP4);
    assert.equal(pollCalls, 2);
    assert.ok(progressLog.some((line) => line.includes('45%')));
    assert.ok(authHeadersSeen.every((h) => h === `Bearer ${TOKEN}`));
    assert.equal(getEventListeners(controller.signal, 'abort').length, 0);

    const payload = capturedPayloads[0];
    assert.equal(payload.model, 'muse-pool/muse-video-2.0');
    assert.equal(payload.duration, 30);
    assert.equal(payload.aspect_ratio, '21:9');
    assert.equal(payload.size, '1680x720');
    assert.equal(payload.video_mode, 'extend');
    assert.equal(payload.seed, 1337);
    assert.ok(typeof payload.input_reference === 'string' && payload.input_reference.startsWith('data:image/png;base64,'));
    assert.ok(typeof payload.last_frame === 'string' && payload.last_frame.startsWith('data:image/png;base64,'));
    assert.ok(Array.isArray(payload.reference_images) && payload.reference_images.length === 2);
    assert.ok(Array.isArray(payload.reference_videos) && payload.reference_videos.length === 2);
    assert.ok((payload.reference_videos as string[])[0].startsWith('data:video/mp4;base64,'));
    assert.equal((payload.reference_videos as string[])[1], 'https://cdn.example.invalid/ref-clip.mp4');
  });

  it('submits POST /v1/images/generations with reference_images and aspect_ratio for b64_json and same-origin url', async () => {
    const TOKEN = 'mp-image-secret-token';
    const captured: Array<Record<string, unknown>> = [];
    let callIndex = 0;

    const { port } = await startMockServer(async (req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }

      if (req.method === 'POST' && url.pathname === '/v1/images/generations') {
        const body = JSON.parse((await readRequestBody(req)).toString('utf8')) as Record<string, unknown>;
        captured.push(body);
        callIndex += 1;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        if (callIndex === 1) {
          res.end(JSON.stringify({ data: [{ b64_json: SYNTHETIC_PNG.toString('base64') }] }));
        } else {
          res.end(JSON.stringify({ data: [{ url: '/media/generated-portrait.png' }] }));
        }
        return;
      }

      if (req.method === 'GET' && url.pathname === '/media/generated-portrait.png') {
        res.writeHead(200, { 'Content-Type': 'image/png' });
        res.end(SYNTHETIC_PNG);
        return;
      }

      res.writeHead(404);
      res.end();
    });

    const b64Res = await generateLocalImage({
      providerId: 'muse-pool',
      baseUrl: `http://localhost:${port}/v1`,
      apiKey: TOKEN,
      notes: 'engine=muse-pool',
      model: 'muse-pool/muse-image-2.0',
      prompt: 'Studio portrait matching both references',
      aspectRatio: '3:4',
      resolution: '1K',
      referenceImages: [SYNTHETIC_PNG, SYNTHETIC_PNG],
    });
    assert.deepEqual(b64Res.outputs[0].buffer, SYNTHETIC_PNG);
    assert.equal(captured[0].aspect_ratio, '3:4');
    assert.equal(captured[0].size, '1024x1360');
    assert.ok(Array.isArray(captured[0].reference_images) && captured[0].reference_images.length === 2);

    const urlRes = await generateLocalImage({
      providerId: 'muse-pool',
      baseUrl: `http://localhost:${port}/v1`,
      apiKey: TOKEN,
      notes: 'engine=muse-pool',
      model: 'muse-pool/muse-image-2.0',
      prompt: 'Cinematic widescreen still',
      aspectRatio: '21:9',
      resolution: '1K',
    });
    assert.deepEqual(urlRes.outputs[0].buffer, SYNTHETIC_PNG);
    assert.equal(captured[1].aspect_ratio, '21:9');
    assert.equal(captured[1].reference_images, undefined);
  });

  it('waits longer than the gateway image budget and honors an explicit image timeout', async () => {
    // Muse Accounts gives image generation 240 s before its own timeout.
    assert.ok(MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS > 240_000);

    const { port } = await startMockServer(async (req, res) => {
      await readRequestBody(req);
      setTimeout(() => {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: [{ b64_json: SYNTHETIC_PNG.toString('base64') }] }));
      }, 400);
    });
    const resolveMedia = async () => {
      throw new Error('no media expected');
    };

    await assert.rejects(
      generateViaMusePoolImage({
        baseUrl: `http://127.0.0.1:${port}/v1`,
        apiKey: 'mp-timeout-token',
        model: 'muse-pool/muse-image-2.0',
        prompt: 'Slow gateway image',
        timeoutMs: 50,
        resolveMedia,
      }),
      /Muse Pool \/v1\/images\/generations failed/,
    );

    const ok = await generateViaMusePoolImage({
      baseUrl: `http://127.0.0.1:${port}/v1`,
      apiKey: 'mp-timeout-token',
      model: 'muse-pool/muse-image-2.0',
      prompt: 'Slow gateway image',
      resolveMedia,
    });
    assert.deepEqual(ok.outputs[0].buffer, SYNTHETIC_PNG);
  });

  it('probes /v1/pool/status with /v1/models fallback and rejects unauthorized requests', async () => {
    const SECRET_TOKEN = 'mp_probe_token_abc123';
    let mode: 'pool_status' | 'fallback_models' | 'unauthorized' = 'pool_status';

    const { port } = await startMockServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (mode === 'unauthorized' || req.headers.authorization !== `Bearer ${SECRET_TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: `Invalid Authorization: Bearer ${SECRET_TOKEN}` }));
        return;
      }
      if (url.pathname === '/v1/pool/status') {
        if (mode === 'fallback_models') {
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'not found' }));
          return;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ready_accounts: 4, cooldown_accounts: 1, running_jobs: 2 }));
        return;
      }
      if (url.pathname === '/v1/models') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          object: 'list',
          data: [{ id: 'muse-pool/muse-video-2.0' }, { id: 'muse-pool/muse-image-2.0' }, { id: 'muse-pool/muse-spark' }, { id: 'muse-pool/muse-video-2.0-fast' }],
        }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const provider: ProviderConfig = {
      id: 'muse-pool',
      kind: 'local-video',
      name: 'Muse Pool',
      enabled: true,
      baseUrl: `http://localhost:${port}/v1`,
      apiKey: SECRET_TOKEN,
      notes: 'engine=muse-pool',
    };

    const statusResult = await testLocalVideoConnection(provider);
    assert.equal(statusResult.ok, true);
    assert.match(statusResult.message, /4 ready/);
    assert.match(statusResult.message, /1 cooldown/);
    assert.match(statusResult.message, /2 running jobs/);
    assert.equal(statusResult.modelCount, 3);
    assert.ok(!statusResult.message.includes(SECRET_TOKEN));

    mode = 'fallback_models';
    const fallbackResult = await testLocalVideoConnection(provider);
    assert.equal(fallbackResult.ok, true);
    assert.match(fallbackResult.message, /\/v1\/models fallback/);
    assert.equal(fallbackResult.modelCount, 4);

    mode = 'unauthorized';
    const unauthResult = await testLocalVideoConnection(provider);
    assert.equal(unauthResult.ok, false);
    assert.match(unauthResult.message, /Bearer API key/i);
    assert.ok(!unauthResult.message.includes(SECRET_TOKEN));
  });

  it('dispatches muse-pool text, image, and video through isolated ProviderService and agent paths plus validates skill catalog', async () => {
    const TOKEN = 'mp-store-dispatch-token';
    const { baseUrl } = await startMockServer(async (req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.headers.authorization !== `Bearer ${TOKEN}`) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'unauthorized' }));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/v1/chat/completions') {
        await readRequestBody(req);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'chatcmpl-mp-1', choices: [{ index: 0, message: { role: 'assistant', content: 'Shot 1: wide alley rain.' }, finish_reason: 'stop' }] }));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/v1/images/generations') {
        await readRequestBody(req);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ data: [{ b64_json: SYNTHETIC_PNG.toString('base64') }] }));
        return;
      }
      if (req.method === 'POST' && url.pathname === '/v1/videos') {
        await readRequestBody(req);
        res.writeHead(202, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id: 'mp_store_v1', status: 'completed' }));
        return;
      }
      if (req.method === 'GET' && url.pathname === '/v1/videos/mp_store_v1/content') {
        res.writeHead(200, { 'Content-Type': 'video/mp4' });
        res.end(SYNTHETIC_MP4);
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const tmpDir = await makeTempDir('opentv-muse-pool-store-');
    const service = new ProviderService(path.join(tmpDir, 'config.json'));
    await service.upsertProvider({ id: 'muse-pool', kind: 'local-video', name: 'Muse Pool', enabled: true, baseUrl, apiKey: TOKEN, notes: 'engine=muse-pool' });

    const textOut = await service.generateText({ providerId: 'muse-pool', model: 'muse-pool/muse-spark', messages: [{ role: 'user', content: 'Draft a 1-shot storyboard.' }] });
    assert.equal(textOut.providerId, 'muse-pool');
    assert.equal(textOut.estimatedCostUsd, 0);
    assert.match(textOut.content, /Shot 1/);

    const imgOut = await service.generateImage({ providerId: 'muse-pool', model: 'muse-pool/muse-image-2.0', prompt: 'Rainy street keyframe', aspectRatio: '16:9' });
    assert.deepEqual(imgOut.outputs[0].buffer, SYNTHETIC_PNG);

    const vidOut = await service.generateVideo({ providerId: 'muse-pool', model: 'muse-pool/muse-video-2.0', prompt: 'Slow dolly push-in on wet neon street', duration: 6, aspectRatio: '16:9' });
    assert.deepEqual(vidOut.outputs[0].buffer, SYNTHETIC_MP4);

    const piSelected = await selectAgentModel(service, 'muse-pool/muse-spark', AbortSignal.timeout(5_000));
    assert.equal(piSelected.source.providerId, 'muse-pool');
    assert.equal(piSelected.model.id, 'muse-pool/muse-spark');
    assert.equal(await piSelected.source.apiKey(), TOKEN);
    assert.equal(await piSelected.source.baseUrl(), baseUrl);

    const target = await currentTextTarget(service, 'muse-pool');
    assert.ok(target);
    assert.equal(target.providerId, 'muse-pool');

    let authorizedBaseUrl = '';
    await service.generateText({
      providerId: 'muse-pool', model: 'muse-pool/muse-spark', messages: [{ role: 'user', content: 'Authorize check.' }],
      authorizeText: async (route) => { authorizedBaseUrl = route.baseUrl; assert.equal(route.apiKey, TOKEN); },
    });
    assert.equal(authorizedBaseUrl, baseUrl);

    const defaultTmpDir = await makeTempDir('opentv-muse-pool-default-url-');
    const defaultService = new ProviderService(path.join(defaultTmpDir, 'config.json'));
    await defaultService.upsertProvider({ id: 'muse-pool', kind: 'local-video', name: 'Muse Pool Default', enabled: true, notes: 'engine=muse-pool' });
    const defaultSelected = await selectAgentModel(defaultService, 'muse-pool/muse-spark', AbortSignal.timeout(5_000));
    assert.equal(await defaultSelected.source.baseUrl(), 'http://127.0.0.1:8317/v1');
    assert.ok(await currentTextTarget(defaultService, 'muse-pool'));

    const catalogResult = await validateRepositorySkillCatalog(DEFAULT_SKILLS_DIR);
    assert.equal(catalogResult.ok, true, catalogResult.ok ? '' : catalogResult.errors.join('\n'));
    if (catalogResult.ok) {
      const cvm = catalogResult.manifest.skills.find((s) => s.id === 'cinematic-video-master');
      assert.ok(cvm);
      assert.equal(cvm.version, '2.4.0');
      for (const reqFile of ['LICENSE', 'SKILL.md', 'README.md', 'CHANGELOG.md', 'references/ultra-realistic-portrait.md']) {
        assert.ok(cvm.files.some((f) => f.path === reqFile));
      }
    }
  });

  it('isolates an invalid enabled muse-pool baseUrl from unrelated BYOK model selections and fails closed when muse-pool is selected', async () => {
    const byokServer = await startMockServer((req, res) => {
      const url = new URL(req.url || '/', 'http://127.0.0.1');
      if (req.method === 'GET' && url.pathname === '/v1/models') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ object: 'list', data: [{ id: 'byok-chat-model', object: 'model' }] }));
        return;
      }
      res.writeHead(404);
      res.end();
    });

    const tmpDir = await makeTempDir('opentv-muse-pool-isolation-');
    const cfgPath = path.join(tmpDir, 'config.json');
    await writeFile(cfgPath, JSON.stringify({
      providers: [
        { id: 'muse-pool', kind: 'local-video', name: 'Broken Muse Pool', enabled: true, baseUrl: 'http://evil.example.invalid:8317/v1', notes: 'engine=muse-pool' },
        { id: 'openai-compatible', kind: 'openai-compatible', name: 'Valid BYOK', enabled: true, baseUrl: byokServer.baseUrl, apiKey: 'byok-test-key', defaultTextModel: 'byok-chat-model' },
      ],
    }));
    const service = new ProviderService(cfgPath);

    const selectedByok = await selectAgentModel(service, 'byok:openai-compatible:byok-chat-model', AbortSignal.timeout(5_000));
    assert.equal(selectedByok.source.providerId, 'openai-compatible');
    assert.equal(selectedByok.model.id, 'byok-chat-model');
    assert.equal(await selectedByok.source.baseUrl(), byokServer.baseUrl);

    const signedOutAccount = {
      id: 'opentv-vela',
      baseUrl: async () => undefined,
      apiKey: async () => undefined,
      listModels: async () => [],
    };
    const autoSelected = await selectAgentModel(service, '', AbortSignal.timeout(5_000), signedOutAccount);
    assert.equal(autoSelected.source.providerId, 'openai-compatible');

    await assert.rejects(
      () => selectAgentModel(service, 'byok:muse-pool:muse-pool/muse-spark', AbortSignal.timeout(5_000)),
      MusePoolEndpointError,
    );
    await assert.rejects(
      () => selectAgentModel(service, 'muse-pool/muse-spark', AbortSignal.timeout(5_000)),
      MusePoolEndpointError,
    );
  });
});
