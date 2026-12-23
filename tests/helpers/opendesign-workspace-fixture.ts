import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { type TestContext } from 'node:test';
import { fileURLToPath } from 'node:url';
import { VALID_PNG_BUFFER } from '../fixtures/media.ts';
import { manageOpenDesignFixture } from '../opendesign-fixture.ts';
import { createServer as createStudio } from '../fixtures/server.ts';
import { clearOpenDesignCaches } from '../../server/providers/opendesign.ts';
import { loadLocalEnvOnce } from '../../server/providers/store.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../..');
const WEB_DIST_DIR = path.join(REPO_ROOT, 'web', 'dist');

interface MockWorkspace {
  workspaceId: string;
  workspaceName: string;
  workspaceType: 'personal' | 'team';
  role: string;
  isDefault?: boolean;
  memberCount: number;
  memberStatus?: string;
  balanceUsd: string;
  planTier: string;
  planStatus: string;
}

export const PLUS_MEDIA_MODELS = [
  {
    model: 'happywan',
    kind: 'video',
    display_name: 'HappyWan',
    description: 'Fast video generation ($0.045/s).',
    enabled: true,
    capabilities: {
      durations: { values: [4, 5, 8, 10], default: 4 },
      resolutions: { values: ['480p', '720p', '1080p'], default: '480p' },
      aspect_ratios: ['9:16', '16:9', '1:1'],
      max_input_images: 1,
    },
  },
  {
    model: 'happywan-lite',
    kind: 'video',
    display_name: 'HappyWan Lite',
    description: 'Lightweight video generation ($0.02/s).',
    pricing: { unit: 'per_second', display: '$0.02/s' },
    enabled: true,
    capabilities: {
      durations: { values: [4, 5], default: 4 },
      resolutions: { values: ['480p', '720p'], default: '480p' },
      aspect_ratios: ['9:16', '16:9', '1:1'],
    },
  },
  {
    model: 'magi-2',
    kind: 'video',
    display_name: 'Magi-2',
    description: 'Cinematic video generation ($0.05/s).',
    enabled: true,
    capabilities: {
      durations: { values: [4, 5, 10], default: 5 },
      resolutions: { values: ['720p', '1080p'], default: '720p' },
      max_input_images: 2,
    },
  },
  { model: 'gpt-image-2', kind: 'image', capabilities: { sizes: { values: ['1K', '2K'] } } },
  {
    model: 'nano-banana-3',
    kind: 'image',
    display_name: 'Nano Banana 3',
    description: 'High quality image generation ($0.017/image).',
    enabled: true,
  },
  {
    model: 'byteplus-tts-2',
    kind: 'audio_speech',
    display_name: 'BytePlus TTS 2',
    description: 'Fast TTS ($0.03/1K chars).',
    enabled: true,
    capabilities: { voices: ['zh_female_1'], default_voice: 'zh_female_1' },
  },
];

// Mirrors TV-104 real Free workspace catalog: only Lite video & Lite image, no standard happywan, no audio.
export const FREE_MEDIA_MODELS = [
  {
    model: 'happywan-lite',
    kind: 'video',
    display_name: 'HappyWan Lite',
    description: 'Lightweight video generation ($0.02/s).',
    enabled: true,
    capabilities: {
      durations: { values: [4, 5], default: 4 },
      resolutions: { values: ['480p', '720p'], default: '480p' },
      aspect_ratios: ['9:16', '16:9', '1:1'],
    },
  },
  {
    model: 'nano-banana-3-lite',
    kind: 'image',
    display_name: 'Nano Banana 3 Lite',
    description: 'Lightweight image generation ($0.008/image).',
    enabled: true,
  },
];

export const LINK_TEXT_MODELS = [
  {
    id: 'deepseek-v4.1-flash',
    name: 'DeepSeek V4.1 Flash',
    default: true,
    enabled: true,
    architecture: { input_modalities: ['text'], output_modalities: ['text'] },
  },
];

export async function createTv104Fixture(t: TestContext, binaries?: { ffprobe?: string; ffmpeg?: string }) {
  const home = await mkdtemp(path.join(os.tmpdir(), 'opentv-7191-'));
  const runtime = manageOpenDesignFixture(t, home);
  const amr = path.join(home, '.amr');
  await mkdir(amr, { recursive: true });
  loadLocalEnvOnce(home);

  runtime.setEnvironment({
    FFPROBE_PATH: binaries?.ffprobe, FFMPEG_PATH: binaries?.ffmpeg,
    HOME: home,
    USERPROFILE: home,
    AMR_HOME: amr,
    OPENTV_HOME: path.join(home, '.opentv'),
    LOCALAPPDATA: home,
    XDG_DATA_HOME: home,
    XDG_CONFIG_HOME: home,
    TEMP: home,
    TMP: home,
    TMPDIR: home,
    OPENTV_VELA_BIN: path.join(home, 'nonexistent-vela'),
    OPENTV_TELEMETRY: '0',
    DO_NOT_TRACK: '1',
    NO_PROXY: '127.0.0.1,localhost',
  });
  clearOpenDesignCaches();

  let controlKey = randomUUID();
  let runtimeKey = randomUUID();
  const tinyMp4 = Buffer.from('00000018667479706d703432', 'hex');

  const workspaces: MockWorkspace[] = [
    {
      workspaceId: 'ws_plus',
      workspaceName: 'Plus Studio',
      workspaceType: 'personal',
      role: 'owner',
      isDefault: true,
      memberCount: 1,
      balanceUsd: '25.0000',
      planTier: 'plus',
      planStatus: 'active',
    },
    {
      workspaceId: 'ws_free',
      workspaceName: 'Free Team',
      workspaceType: 'team',
      role: 'member',
      memberCount: 2,
      balanceUsd: '0.0000',
      planTier: 'free',
      planStatus: 'active',
    },
  ];

  workspaces.push({ ...workspaces[0], isDefault: false, workspaceId: 'ws_go', workspaceName: 'Go', planTier: 'go' });

  const state: {
    videoFault?: string;
    taskError?: unknown;
    videoErrorBody?: Record<string, string>;
    rejectUpload?: boolean;
    chatAttempts: number;
    taskKeys: Set<string>;
    switchAccount: () => Promise<void>;
    workspaceStatus?: number;
    workspaceProbes: number;
    atlasImages: number;
    atlasSubmissions: number;
    compatibleImages: number;
    rejectMedia?: string[];
    beforeChatResponse?: () => Promise<void>;
    mediaStatus: number;
    running?: boolean;
    onVideoPoll?: () => 'queued' | 'running' | undefined;
    terminalStatus?: 'failed' | 'expired' | 'cancelled';
    videoCost?: number | string | null;
    rejectSubmit?: boolean;
    holdSubmit?: Promise<void>;
    submitStarted?: boolean;
    submitClosed?: boolean;
    contentStatus?: number;
    videoContent?: Buffer;
    videoReads: string[];
    freeModels?: unknown[];
    plusModels?: unknown[];
    estimates: Array<Record<string, unknown>>;
    estimateStatus: number;
    estimateRange?: boolean;
    mediaStatusByWorkspace: Record<string, number | undefined>;
    videoSubmissions: Array<{ model: string; workspaceId?: string; body: Record<string, unknown> }>;
    imageSubmissions: Array<{ model: string; workspaceId?: string; body: Record<string, unknown> }>;
    chatRequests: Array<{ workspaceId?: string; body: Record<string, unknown> }>;
    scriptedToolCall?: (reqBody: Record<string, unknown>) =>
      | { kind: 'tool'; toolName: string; args: Record<string, unknown>; id?: string }
      | { kind: 'text'; text: string };
  } = {
    chatAttempts: 0,
    taskKeys: new Set(),
    async switchAccount() {
      controlKey = randomUUID();
      runtimeKey = randomUUID();
      await writeFile(path.join(amr, 'config.json'), JSON.stringify({
        profiles: { prod: { apiUrl, linkUrl: apiUrl + '/link', controlKey, runtimeKey, user: { id: 'user-b' } } },
      }));
      clearOpenDesignCaches();
    },
    workspaceProbes: 0,
    atlasImages: 0,
    atlasSubmissions: 0,
    compatibleImages: 0,
    mediaStatus: 200,
    estimates: [],
    estimateStatus: 200,
    mediaStatusByWorkspace: {},
    videoSubmissions: [],
    videoReads: [],
    imageSubmissions: [],
    chatRequests: [],
  };

  const upstream = createHttpServer(async (req, res) => {
    const url = req.url || '/';
    const auth = req.headers.authorization;
    const wsHeader =
      typeof req.headers['x-vela-workspace-id'] === 'string'
        ? req.headers['x-vela-workspace-id']
        : undefined;

    const json = (body: unknown, status = 200) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(body));
    };

    if (url === '/atlas/api/v1/model/generateImage') {
      state.atlasImages++;
      return json({ data: { status: 'completed', outputs: ['data:image/png;base64,' + VALID_PNG_BUFFER.toString('base64')] } });
    }
    if (url === '/atlas/api/v1/models') {
      return json({ data: [] });
    }

    if (url === '/byok/v1/models') return json({ data: [{ id: 'byok-text' }, { id: 'gpt-image-1' }] });
    if (url === '/byok/v1/images/generations') {
      state.compatibleImages++;
      return json({ data: [{ b64_json: VALID_PNG_BUFFER.toString('base64') }] });
    }
    if (url === '/byok/v1/chat/completions') {
      return json({ choices: [{ message: { role: 'assistant', content: 'BYOK result' }, finish_reason: 'stop' }] });
    }
    if (url === '/atlas/api/v1/model/generateVideo') {
      state.atlasSubmissions++;
      return json({ id: 'byok-video' });
    }
    if (url === '/atlas/api/v1/model/prediction/byok-video') {
      return json({ status: 'completed', outputs: ['data:video/mp4;base64,' + tinyMp4.toString('base64')] });
    }

    if (url === '/api/v1/workspaces') {
      state.workspaceProbes++;
      if (state.workspaceStatus) return json({}, state.workspaceStatus);
      if (auth !== `Bearer ${controlKey}`) return json({ error: 'unauthorized' }, 401);
      return json({
        items: workspaces.map((w) => ({
          workspaceId: w.workspaceId,
          workspaceName: w.workspaceName,
          workspaceType: w.workspaceType,
          role: w.role,
          ...(w.isDefault ? { isDefault: true } : {}),
          memberCount: w.memberCount,
          memberStatus: w.memberStatus ?? 'active',
          lifecycleState: 'active',
        })),
      });
    }

    const snapMatch = /^\/api\/v1\/workspaces\/([^/]+)\/billing\/snapshot$/.exec(url);
    if (snapMatch) {
      if (auth !== `Bearer ${controlKey}`) return json({ error: 'unauthorized' }, 401);
      const wsId = decodeURIComponent(snapMatch[1]);
      const ws = workspaces.find((w) => w.workspaceId === wsId);
      if (!ws) return json({ error: 'not_found' }, 404);
      return json({
        schemaVersion: 1,
        billingMode: 'shared',
        workspaceId: ws.workspaceId,
        billing: { billingState: ws.planStatus, planId: ws.planTier },
        plan: {
          tier: ws.planTier,
          interval: ws.planTier === 'free' ? null : 'monthly',
          status: ws.planStatus,
          currentPeriodEnd: '2026-12-31T00:00:00.000Z',
        },
        wallet: {
          balanceUsd: ws.balanceUsd,
          expiresAt: '2026-12-31T00:00:00.000Z',
          updatedAt: '2026-12-16T02:00:00.000Z',
        },
        walletBreakdown: [{ kind: 'plan_grant', amountUsd: ws.balanceUsd }],
      });
    }

    if (url === '/api/v1/billing/summary') {
      if (auth !== `Bearer ${controlKey}`) return json({ error: 'unauthorized' }, 401);
      return json({
        balanceUsd: '25.0000',
        subscriptionCreditsUsd: '25.0000',
        rechargeCreditsUsd: '0.0000',
        totalAvailableCreditsUsd: '25.0000',
        membershipTier: 'plus',
        billingInterval: 'monthly',
        subscriptionStatus: 'active',
      });
    }

    if (req.method === 'POST' && url === '/api/v1/media/pricing/estimate') {
      if (auth !== `Bearer ${controlKey}`) return json({}, 403);
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw);
      state.estimates.push(body);
      if (wsHeader === 'ws_plus') {
        if (body.model === 'gpt-image-2') return json({ error: 'model_unpriced' }, 500);
        if (body.model !== 'magi-2') return json({}, 400);
        return json({
          credits: body.duration * (body.resolution === '1080p' ? 800 : 500),
          exact: !state.estimateRange, is_estimate: true, range: state.estimateRange,
        }, state.estimateStatus);
      }
      if (wsHeader !== 'ws_free') return json({}, 403);
      return json({
        credits: body.model === 'happywan-lite' ? 100 : 10, exact: !state.estimateRange, range: state.estimateRange,
      }, state.estimateStatus);
    }

    if (url === '/api/v1/media/models?include_audio=true&expand=schema') {
      if (auth !== `Bearer ${controlKey}`) return json({ error: 'unauthorized' }, 401);
      const effectiveStatus = (wsHeader ? state.mediaStatusByWorkspace[wsHeader] : undefined) ?? state.mediaStatus;
      if (effectiveStatus !== 200) {
        return json({ error: 'media_catalog_unavailable' }, effectiveStatus);
      }
      const models = wsHeader === 'ws_free' ? state.freeModels ?? FREE_MEDIA_MODELS : state.plusModels ?? PLUS_MEDIA_MODELS;
      return json({ models });
    }

    if (url === '/link/v1/models') {
      if (auth !== `Bearer ${runtimeKey}`) return json({ error: 'unauthorized' }, 401);
      return json({ data: LINK_TEXT_MODELS });
    }

    if (state.rejectMedia && req.method === 'POST' && url.startsWith('/api/v1/media/')) {
      state.rejectMedia.push(url + ':' + wsHeader);
      return json({ error: 'access_denied' }, 403);
    }

    if (req.method === 'POST' && url === '/api/v1/media/uploads') {
      if (state.rejectUpload) return json({}, 503);
      return json({ asset_id: 'first-frame', upload_url: apiUrl + '/first-frame' });
    }
    if (req.method === 'PUT' && url === '/first-frame') return json({});
    if (req.method === 'POST' && url === '/api/v1/media/uploads/first-frame/commit') return json({});

    if (req.method === 'POST' && url === '/api/v1/media/videos/tasks') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw) as Record<string, unknown>;
      res.once('close', () => { state.submitClosed = true; });
      state.submitStarted = true;
      await state.holdSubmit;
      if (res.destroyed) return;
      if (state.rejectSubmit) return json(state.videoErrorBody ?? {}, 503);
      state.taskKeys.add(String(req.headers['idempotency-key']));
      state.videoSubmissions.push({
        model: String(body.model ?? ''),
        workspaceId: wsHeader,
        body,
      });
      if (state.videoFault?.endsWith('_exceeded')) return json({ error: state.videoFault }, 429);
      if (state.videoSubmissions.length === 1) {
        if (state.videoFault === 'disconnect') return res.destroy();
        if (state.videoFault === 'reject') return json({ error: 'invalid_request' }, 400);
      }
      return json({ task_id: `vid-task-${state.videoSubmissions.length}` });
    }

    if (req.method === 'GET' && /^\/api\/v1\/media\/videos\/tasks\/[^/]+$/.test(url)) {
      if (state.videoCost !== undefined && wsHeader !== 'ws_plus') return json({}, 403);
      state.videoReads.push(url);
      if (state.terminalStatus) return json({ status: state.terminalStatus, error: state.taskError });
      const status = state.onVideoPoll?.();
      if (status || state.running) return json({ status: status ?? 'running' });
      return json({ status: 'succeeded', actual_cost_usd: state.videoCost === null ? undefined : state.videoCost ?? 0.18 });
    }

    if (req.method === 'GET' && /^\/api\/v1\/media\/videos\/tasks\/[^/]+\/content$/.test(url)) {
      if (state.videoCost !== undefined && wsHeader !== 'ws_plus') return json({}, 403);
      state.videoReads.push(url);
      if (state.contentStatus) return json(state.videoErrorBody ?? {}, state.contentStatus);
      if (state.videoFault === 'download') {
        state.videoFault = undefined;
        return json({}, 503);
      }
      res.writeHead(200, { 'Content-Type': 'video/mp4' });
      res.end(state.videoContent ?? tinyMp4);
      return;
    }

    if (req.method === 'POST' && url === '/api/v1/media/images/generations') {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw) as Record<string, unknown>;
      state.imageSubmissions.push({
        model: String(body.model ?? ''),
        workspaceId: wsHeader,
        body,
      });
      return json({ task_id: `img-task-${state.imageSubmissions.length}` });
    }

    if (req.method === 'POST' && url === '/link/v1/chat/completions') {
      state.chatAttempts++;
      if (auth !== `Bearer ${runtimeKey}`) return json({ error: 'unauthorized' }, 401);
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = JSON.parse(raw) as Record<string, unknown>;
      state.chatRequests.push({ workspaceId: wsHeader, body });
      await state.beforeChatResponse?.();
      const decision = state.scriptedToolCall
        ? state.scriptedToolCall(body)
        : { kind: 'text' as const, text: 'QA completed' };

      if (body.stream) {
        res.writeHead(200, { 'Content-Type': 'text/event-stream' });
        const send = (delta: Record<string, unknown>, finish_reason: string | null) => {
          res.write(
            `data: ${JSON.stringify({
              id: `chat-${state.chatRequests.length}`,
              model: String(body.model ?? 'deepseek-v4.1-flash'),
              choices: [{ index: 0, delta, finish_reason }],
            })}\n\n`,
          );
        };
        if (decision.kind === 'tool') {
          send(
            {
              role: 'assistant',
              tool_calls: [
                {
                  id: decision.id ?? `call-${state.chatRequests.length}`,
                  index: 0,
                  type: 'function',
                  function: {
                    name: decision.toolName,
                    arguments: JSON.stringify(decision.args),
                  },
                },
              ],
            },
            null,
          );
          send({}, 'tool_calls');
        } else {
          send({ role: 'assistant', content: decision.text }, 'stop');
        }
        res.end('data: [DONE]\n\n');
        return;
      }

      if (decision.kind === 'tool') {
        return json({
          id: `chat-${state.chatRequests.length}`,
          choices: [
            {
              index: 0,
              finish_reason: 'tool_calls',
              message: {
                role: 'assistant',
                content: null,
                tool_calls: [
                  {
                    id: decision.id ?? `call-${state.chatRequests.length}`,
                    type: 'function',
                    function: {
                      name: decision.toolName,
                      arguments: JSON.stringify(decision.args),
                    },
                  },
                ],
              },
            },
          ],
          usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
        });
      }
      return json({
        id: `chat-${state.chatRequests.length}`,
        choices: [
          {
            index: 0,
            finish_reason: 'stop',
            message: { role: 'assistant', content: decision.text },
          },
        ],
        usage: { prompt_tokens: 10, completion_tokens: 10, total_tokens: 20 },
      });
    }

    return json({ error: 'not_found' }, 404);
  });

  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  runtime.trackUpstream(upstream);
  const address = upstream.address();
  assert.ok(address && typeof address === 'object');
  const apiUrl = `http://127.0.0.1:${address.port}`;

  await writeFile(
    path.join(amr, 'config.json'),
    JSON.stringify({
      profiles: {
        prod: {
          apiUrl,
          linkUrl: `${apiUrl}/link`,
          controlKey,
          runtimeKey,
          user: { id: 'user-7191', email: 'qa-7191@example.com', name: 'TV-104 Tester' },
        },
      },
    }),
  );
  clearOpenDesignCaches();

  const studio = await createStudio({
    projectsDir: path.join(home, 'projects'),
    configPath: path.join(home, 'config.json'),
    templatesPath: path.join(home, 'templates.json'),
    enableWatcher: false,
    writeRuntimeState: false,
    webDistDir: existsSync(path.join(WEB_DIST_DIR, 'index.html')) ? WEB_DIST_DIR : undefined,
  });
  runtime.trackStudio(studio);
  await studio.providers.upsertProvider({
    id: 'atlascloud',
    kind: 'atlascloud',
    enabled: true,
    baseUrl: `${apiUrl}/atlas`,
    apiKey: '',
  });
  const { url } = await studio.listen(0, '127.0.0.1');

  return { home, runtime, apiUrl, url, studio, state, workspaces };
}
