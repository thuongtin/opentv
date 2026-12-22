import { setTimeout as delay } from 'node:timers/promises';
import type { ProviderConfig, ProviderTestResult } from '../../shared/types.ts';
import { buildProviderConnectionFailure, extractSafeEndpointTarget } from '../../shared/provider-errors.ts';
import { summarizeMusePoolStatus, type MusePoolStatusSnapshot } from '../../shared/muse-pool.ts';
import { loopbackFetch } from '../loopback-fetch.ts';
import {
  buildMusePoolHeaders,
  clampMusePoolDuration,
  createRequestSignal,
  DEFAULT_MUSE_POOL_URL,
  extractMusePoolVideoRequestExtras,
  formatMusePoolHttpError,
  inferImageMimeFromBytes,
  MUSE_POOL_ASPECT_RATIOS,
  MUSE_POOL_REQUEST_ID_RE,
  MusePoolEndpointError,
  normalizeMusePoolEndpoints,
  normalizeMusePoolLoopbackUrl,
  normalizeMusePoolTextBaseUrl,
  parseJsonObject,
  resolveMusePoolAspectAndSize,
  resolveMusePoolRequestId,
  resolveMusePoolVideoMode,
  resolveSameOriginMusePoolUrl,
  resolveVideoReference,
  sanitizeMusePoolErrorDetail,
  summarizePoolStatus,
  toDataUrl,
  type MusePoolAspectRatio,
  type MusePoolGenerationResult,
  type MusePoolImageGenerationOptions,
  type MusePoolMediaInput,
  type MusePoolMediaOutput,
  type MusePoolVideoGenerationOptions,
  type MusePoolVideoJobResponse,
  type MusePoolVideoMode,
} from './muse-pool-media.ts';
import {
  classifyMusePoolTransportError,
  createMusePoolClientJobId,
  createMusePoolOutage,
  MUSE_POOL_MAX_AUTO_RESUBMITS,
  MUSE_POOL_NOT_SUBMITTED_ERROR_CODES,
  MUSE_POOL_TRANSIENT_HTTP_STATUSES,
  musePoolImageUnreachableMessage,
  musePoolJobLostMessage,
  musePoolJobStoppedMessage,
  musePoolPollUnreachableMessage,
  musePoolResubmitLimitMessage,
  musePoolSubmitUncertainMessage,
  musePoolSubmitUnreachableMessage,
} from './muse-pool-reconnect.ts';
import { isMusePoolJobWaiting, MUSE_POOL_VIDEO_QUEUE_LIMIT_MS } from './muse-pool-queue.ts';

export {
  clampMusePoolDuration,
  DEFAULT_MUSE_POOL_URL,
  extractMusePoolVideoRequestExtras,
  MUSE_POOL_ASPECT_RATIOS,
  MusePoolEndpointError,
  normalizeMusePoolEndpoints,
  normalizeMusePoolLoopbackUrl,
  normalizeMusePoolTextBaseUrl,
  MUSE_POOL_REQUEST_ID_RE,
  resolveMusePoolAspectAndSize,
  resolveMusePoolRequestId,
  resolveMusePoolVideoMode,
  resolveSameOriginMusePoolUrl,
  sanitizeMusePoolErrorDetail,
  type MusePoolAspectRatio,
  type MusePoolGenerationResult,
  type MusePoolImageGenerationOptions,
  type MusePoolMediaInput,
  type MusePoolMediaOutput,
  type MusePoolVideoGenerationOptions,
  type MusePoolVideoMode,
};

// Muse Accounts answers POST /v1/images/generations synchronously and gives the
// image generation up to 240 s, plus any time spent in its queue, which it does
// not report. A shorter client timeout aborts jobs that are still waiting there.
export const MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS = 60 * 60_000;

export async function musePoolLoopbackRequest(
  input: string | URL,
  init: RequestInit = {},
): Promise<Response> {
  const raw = typeof input === 'string' ? input : input.href;
  const normalized = normalizeMusePoolLoopbackUrl(raw);
  const { body, headers, method, signal } = init;
  return loopbackFetch(normalized, { body, headers, method, signal });
}

async function fetchText(
  url: string,
  init: Omit<RequestInit, 'signal'>,
  userSignal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<{ ok: boolean; status: number; text: string }> {
  const managed = createRequestSignal(userSignal, timeoutMs);
  try {
    const res = await loopbackFetch(url, { ...init, signal: managed.signal });
    const text = await res.text().catch(() => {
      // fail-open: body text may fail mid-read on abrupt disconnect; caller checks status/JSON
      return '';
    });
    return { ok: res.ok, status: res.status, text };
  } finally {
    managed.cleanup();
  }
}

async function downloadBinary(
  rawUrl: string,
  gatewayRootUrl: string,
  apiKey: string | undefined,
  signal: AbortSignal | undefined,
  timeoutMs: number,
  fallbackMime: string,
  context: string,
  requestId?: string,
): Promise<MusePoolMediaOutput> {
  const safeUrl = resolveSameOriginMusePoolUrl(rawUrl, gatewayRootUrl);
  const managed = createRequestSignal(signal, timeoutMs);
  try {
    const res = await loopbackFetch(safeUrl, {
      method: 'GET',
      headers: buildMusePoolHeaders(apiKey, {}, requestId),
      signal: managed.signal,
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => {
        // fail-open: response body is diagnostic-only when throwing HTTP error
        return '';
      });
      throw formatMusePoolHttpError(context, res.status, errText, apiKey, requestId);
    }
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0) throw new Error(`${context}: empty content`);
    const headerMime = res.headers.get('content-type')?.split(';')[0]?.trim();
    const mimeType = headerMime || (fallbackMime === 'image/png' ? inferImageMimeFromBytes(buffer) : fallbackMime);
    return { buffer, mimeType, sourceUrl: safeUrl };
  } finally {
    managed.cleanup();
  }
}

export async function testMusePoolConnection(
  provider: ProviderConfig,
  modelCount: number,
  startedAt: number,
): Promise<ProviderTestResult> {
  let rootUrl = '';
  let v1Url = '';
  try {
    ({ rootUrl, v1Url } = normalizeMusePoolEndpoints(provider.baseUrl));
  } catch (err) {
    return buildProviderConnectionFailure(err, {
      providerKind: 'local-video',
      baseUrl: provider.baseUrl,
      apiKey: provider.apiKey,
      latencyMs: Date.now() - startedAt,
    });
  }

  const safeTarget = extractSafeEndpointTarget(rootUrl);
  const targetSuffix = safeTarget ? ` (${safeTarget})` : '';
  const headers = buildMusePoolHeaders(provider.apiKey, { Accept: 'application/json' });

  try {
    const statusRes = await fetchText(`${v1Url}/pool/status`, { method: 'GET', headers }, undefined, 5_000);
    if (statusRes.status === 401 || statusRes.status === 403) {
      return { ok: false, message: `Muse Pool gateway requires a valid Bearer API key${targetSuffix}`, latencyMs: Date.now() - startedAt };
    }
    if (statusRes.ok) {
      let parsed: Record<string, unknown>;
      try {
        parsed = parseJsonObject<Record<string, unknown>>(statusRes.text, 'invalid JSON');
      } catch {
        return { ok: false, message: `Muse Pool /v1/pool/status returned invalid JSON${targetSuffix}`, latencyMs: Date.now() - startedAt };
      }
      const { summary, reportedModels } = summarizePoolStatus(parsed);
      return { ok: true, message: summary, modelCount: Math.max(modelCount, reportedModels ?? 0), latencyMs: Date.now() - startedAt };
    }

    if (statusRes.status === 404 || statusRes.status === 405 || statusRes.status === 501) {
      const modelsRes = await fetchText(`${v1Url}/models`, { method: 'GET', headers }, undefined, 5_000);
      if (modelsRes.status === 401 || modelsRes.status === 403) {
        return { ok: false, message: `Muse Pool gateway requires a valid Bearer API key${targetSuffix}`, latencyMs: Date.now() - startedAt };
      }
      if (!modelsRes.ok) {
        const detail = sanitizeMusePoolErrorDetail(modelsRes.text, provider.apiKey);
        return {
          ok: false,
          message: detail
            ? `Muse Pool /v1/models returned HTTP ${modelsRes.status}${targetSuffix}: ${detail}`
            : `Muse Pool /v1/models returned HTTP ${modelsRes.status}${targetSuffix}`,
          latencyMs: Date.now() - startedAt,
        };
      }
      let modelsJson: { data?: Array<{ id?: string }> };
      try {
        modelsJson = parseJsonObject<{ data?: Array<{ id?: string }> }>(modelsRes.text, 'invalid JSON');
      } catch {
        return { ok: false, message: `Muse Pool /v1/models returned invalid JSON${targetSuffix}`, latencyMs: Date.now() - startedAt };
      }
      const remoteCount = Array.isArray(modelsJson.data) ? modelsJson.data.length : undefined;
      return {
        ok: true,
        message: remoteCount !== undefined
          ? `Connected to Muse Pool gateway (${remoteCount} models via /v1/models fallback)`
          : 'Connected to Muse Pool gateway (/v1/models fallback)',
        modelCount: Math.max(modelCount, remoteCount ?? 0),
        latencyMs: Date.now() - startedAt,
      };
    }

    const detail = sanitizeMusePoolErrorDetail(statusRes.text, provider.apiKey);
    return {
      ok: false,
      message: detail
        ? `Muse Pool /v1/pool/status returned HTTP ${statusRes.status}${targetSuffix}: ${detail}`
        : `Muse Pool /v1/pool/status returned HTTP ${statusRes.status}${targetSuffix}`,
      latencyMs: Date.now() - startedAt,
    };
  } catch (err) {
    return buildProviderConnectionFailure(err, {
      providerKind: 'local-video',
      baseUrl: rootUrl,
      apiKey: provider.apiKey,
      latencyMs: Date.now() - startedAt,
    });
  }
}

/** Reads /v1/pool/status for the settings page. Returns counts only, never account labels or the key. */
export async function readMusePoolStatus(provider: ProviderConfig): Promise<MusePoolStatusSnapshot> {
  const startedAt = Date.now();
  let v1Url: string;
  try {
    ({ v1Url } = normalizeMusePoolEndpoints(provider.baseUrl));
  } catch {
    return { ok: false, error: 'invalid' };
  }
  // The gateway is always loopback; show host:port plus the fixed /v1 prefix.
  const host = extractSafeEndpointTarget(v1Url);
  const gateway = host ? `${host}/v1` : undefined;
  const headers = buildMusePoolHeaders(provider.apiKey, { Accept: 'application/json' });
  let res: Awaited<ReturnType<typeof fetchText>>;
  try {
    res = await fetchText(`${v1Url}/pool/status`, { method: 'GET', headers }, undefined, 5_000);
  } catch {
    return { ok: false, gateway, error: 'unreachable', latencyMs: Date.now() - startedAt };
  }
  const latencyMs = Date.now() - startedAt;
  if (res.status === 401 || res.status === 403) return { ok: false, gateway, error: 'unauthorized', httpStatus: res.status, latencyMs };
  if (!res.ok) return { ok: false, gateway, error: 'http', httpStatus: res.status, latencyMs };
  let parsed: Record<string, unknown>;
  try {
    parsed = parseJsonObject<Record<string, unknown>>(res.text, 'invalid JSON');
  } catch {
    return { ok: false, gateway, error: 'invalid', latencyMs };
  }
  return { ok: true, gateway, ...summarizeMusePoolStatus(parsed), latencyMs };
}

export async function generateViaMusePoolVideo(
  opts: MusePoolVideoGenerationOptions,
): Promise<MusePoolGenerationResult> {
  if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');

  const { rootUrl, v1Url } = normalizeMusePoolEndpoints(opts.baseUrl);
  const videosUrl = `${v1Url}/videos`;
  const duration = clampMusePoolDuration(opts.duration);
  const { aspectRatio, size } = resolveMusePoolAspectAndSize(opts.aspectRatio, opts.resolution);
  const videoMode = resolveMusePoolVideoMode(opts.videoMode, opts.mode);
  const requestId = resolveMusePoolRequestId(opts.requestId);

  const payload: Record<string, unknown> = {
    model: opts.model,
    prompt: opts.prompt,
    size,
    duration,
    aspect_ratio: aspectRatio,
    video_mode: videoMode,
    ...(opts.seed !== undefined ? { seed: opts.seed } : {}),
  };

  if (opts.image) payload.input_reference = await toDataUrl(opts.image, 'first_frame.png', opts.resolveMedia, opts.signal);
  if (opts.lastImage) payload.last_frame = await toDataUrl(opts.lastImage, 'last_frame.png', opts.resolveMedia, opts.signal);
  if (opts.referenceImages?.length) {
    const refs: string[] = [];
    for (let i = 0; i < opts.referenceImages.length; i++) {
      refs.push(await toDataUrl(opts.referenceImages[i], `ref_${i + 1}.png`, opts.resolveMedia, opts.signal));
    }
    payload.reference_images = refs;
  }
  if (opts.referenceVideos?.length) {
    const refVideos: string[] = [];
    for (const refVideo of opts.referenceVideos) {
      if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');
      refVideos.push(await resolveVideoReference(refVideo));
    }
    payload.reference_videos = refVideos;
  }
  if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');

  await opts.onProgress?.('Submitting video job to Muse Pool gateway...');

  const cancelledError = () => new Error('Muse Pool video generation cancelled');
  const outage = createMusePoolOutage(opts, opts.signal, opts.onProgress);
  let jobId: string | undefined;
  let cancelDispatched = false;
  let deadline = Number.POSITIVE_INFINITY;

  const cancelRemoteJob = async (): Promise<void> => {
    if (!jobId || cancelDispatched) return;
    cancelDispatched = true;
    const cancelSig = createRequestSignal(undefined, 5_000);
    try {
      await loopbackFetch(`${videosUrl}/${encodeURIComponent(jobId)}`, {
        method: 'DELETE',
        headers: buildMusePoolHeaders(opts.apiKey, {}, requestId),
        signal: cancelSig.signal,
      }).catch(() => {
        // fail-open: remote cancellation is best-effort before rejecting aborted call
        return undefined;
      });
    } finally {
      cancelSig.cleanup();
    }
  };

  // Reads a job, waiting out gateway outages. Returns null when the gateway
  // answers 404 (it restarted, or never received the job).
  const lookupJob = async (id: string, onUnreachable: () => Error): Promise<MusePoolVideoJobResponse | null> => {
    for (;;) {
      if (opts.signal?.aborted) throw cancelledError();
      let res: { ok: boolean; status: number; text: string };
      try {
        res = await fetchText(
          `${videosUrl}/${encodeURIComponent(id)}`,
          { method: 'GET', headers: buildMusePoolHeaders(opts.apiKey, { Accept: 'application/json' }, requestId) },
          opts.signal,
          15_000,
        );
      } catch (err) {
        if (opts.signal?.aborted) throw cancelledError();
        if (!classifyMusePoolTransportError(err)) throw err;
        if (await outage.wait()) continue;
        throw onUnreachable();
      }
      if (MUSE_POOL_TRANSIENT_HTTP_STATUSES.has(res.status) || (res.ok && !res.text.trim())) {
        if (await outage.wait()) continue;
        throw onUnreachable();
      }
      // Time spent waiting for the gateway does not count against the render budget.
      deadline += outage.reset();
      if (res.status === 404) return null;
      if (!res.ok) throw formatMusePoolHttpError('Muse Pool video poll failed', res.status, res.text, opts.apiKey, requestId);
      return parseJsonObject<MusePoolVideoJobResponse>(res.text, `Muse Pool video poll returned invalid JSON for job ${id}`);
    }
  };

  // Sends the job with a client-chosen job_id, so a resend reaching a gateway
  // that already has it is deduplicated instead of rendering twice.
  const submitJob = async (clientJobId: string): Promise<MusePoolVideoJobResponse> => {
    const body = JSON.stringify({ ...payload, job_id: clientJobId });
    for (;;) {
      if (opts.signal?.aborted) throw cancelledError();
      let res: { ok: boolean; status: number; text: string };
      try {
        res = await fetchText(
          videosUrl,
          { method: 'POST', headers: buildMusePoolHeaders(opts.apiKey, { 'Content-Type': 'application/json' }, requestId), body },
          opts.signal,
          60_000,
        );
      } catch (err) {
        if (opts.signal?.aborted) throw cancelledError();
        const failure = classifyMusePoolTransportError(err);
        if (failure === 'refused') {
          if (await outage.wait()) continue;
          throw new Error(musePoolSubmitUnreachableMessage(outage.windowMs));
        }
        if (failure === 'dropped') {
          const found = await lookupJob(clientJobId, () => new Error(musePoolSubmitUncertainMessage()));
          if (found) return { ...found, id: typeof found.id === 'string' && found.id.trim() ? found.id : clientJobId };
          throw new Error(musePoolSubmitUncertainMessage());
        }
        throw new Error(`Muse Pool /v1/videos request failed: ${sanitizeMusePoolErrorDetail(err instanceof Error ? err.message : String(err), opts.apiKey)}`);
      }
      // 503 on POST /v1/videos means the pool was paused or not ready: no job was created.
      if (res.status === 503) {
        if (await outage.wait()) continue;
        throw new Error(musePoolSubmitUnreachableMessage(outage.windowMs));
      }
      outage.reset();
      if (!res.ok) throw formatMusePoolHttpError('Muse Pool /v1/videos failed', res.status, res.text, opts.apiKey, requestId);
      return parseJsonObject<MusePoolVideoJobResponse>(res.text, 'Muse Pool /v1/videos returned invalid JSON');
    }
  };

  const extractDirectOutput = async (body: MusePoolVideoJobResponse): Promise<MusePoolMediaOutput[] | null> => {
    if (Array.isArray(body.data) && body.data.length > 0) {
      const outs: MusePoolMediaOutput[] = [];
      for (const item of body.data) {
        if (item.b64_json) outs.push({ buffer: Buffer.from(item.b64_json, 'base64'), mimeType: 'video/mp4' });
        else if (item.url) outs.push(await downloadBinary(item.url, rootUrl, opts.apiKey, opts.signal, 120_000, 'video/mp4', 'Muse Pool video download failed', requestId));
      }
      if (outs.length > 0) return outs;
    }
    const singleUrl = body.url || body.video_url || body.output_url || body.outputs?.[0];
    if (singleUrl) {
      return [await downloadBinary(singleUrl, rootUrl, opts.apiKey, opts.signal, 120_000, 'video/mp4', 'Muse Pool video download failed', requestId)];
    }
    return null;
  };

  // Polls one job to the end. Returns 'resubmit' only when the gateway reports
  // that the job never reached the upstream service.
  const pollJob = async (initial: MusePoolVideoJobResponse, id: string): Promise<MusePoolGenerationResult | 'resubmit'> => {
    let job = initial;
    const renderBudgetMs = opts.timeoutMs ?? 15 * 60_000;
    const queueLimit = Date.now() + (opts.queueTimeoutMs ?? MUSE_POOL_VIDEO_QUEUE_LIMIT_MS);
    deadline = Date.now() + renderBudgetMs;
    let pollDelayMs = Math.max(5, opts.pollIntervalMs ?? 250);
    const maxPollDelayMs = opts.pollIntervalMs !== undefined ? Math.max(5, opts.pollIntervalMs) : 1_500;

    while (Date.now() < deadline) {
      if (opts.signal?.aborted) throw cancelledError();
      const status = (job.status || '').toLowerCase();
      // The render budget starts when the job leaves the gateway queue.
      if (isMusePoolJobWaiting(job) && Date.now() < queueLimit) deadline = Date.now() + renderBudgetMs;
      if (status === 'cancelled' || status === 'canceled') {
        throw new Error(musePoolJobStoppedMessage(id));
      }
      if (status === 'failed' || status === 'error') {
        if (MUSE_POOL_NOT_SUBMITTED_ERROR_CODES.has(musePoolJobErrorCode(job.error))) return 'resubmit';
        const rawErr = typeof job.error === 'string' ? job.error : job.error !== undefined ? JSON.stringify(job.error) : status;
        const safeDetail = sanitizeMusePoolErrorDetail(rawErr, opts.apiKey);
        throw new Error(safeDetail ? `Muse Pool video job ${id} failed: ${safeDetail}` : `Muse Pool video job ${id} failed (${status})`);
      }
      if (status === 'completed' || status === 'succeeded' || status === 'done') {
        const direct = await extractDirectOutput(job);
        if (direct) return { outputs: direct, predictionId: id };
        const contentUrl = `${videosUrl}/${encodeURIComponent(id)}/content`;
        return {
          outputs: [await downloadBinary(contentUrl, rootUrl, opts.apiKey, opts.signal, 120_000, 'video/mp4', 'Muse Pool video download failed', requestId)],
          predictionId: id,
        };
      }

      const pct = typeof job.progress === 'number' && Number.isFinite(job.progress) ? ` ${Math.round(job.progress)}%` : '';
      await opts.onProgress?.(`Muse Pool rendering${pct} (${job.status || 'queued'})...`);
      await delay(pollDelayMs, undefined, { signal: opts.signal });
      pollDelayMs = Math.min(maxPollDelayMs, Math.round(pollDelayMs * 1.5));

      const next = await lookupJob(id, () => new Error(musePoolPollUnreachableMessage(id, outage.windowMs)));
      if (!next) throw new Error(musePoolJobLostMessage(id));
      job = next;
    }
    throw new Error(`Muse Pool video job ${id} timed out`);
  };

  try {
    // The gateway names the job after the client job_id, so a cancellation that
    // arrives while a POST is in flight still targets the job it may create.
    let clientJobId = createMusePoolClientJobId();
    jobId = clientJobId;
    let job = await submitJob(clientJobId);
    for (let resubmits = 0; ; resubmits++) {
      jobId = typeof job.id === 'string' && job.id.trim() ? job.id.trim() : undefined;
      cancelDispatched = false;
      if (opts.signal?.aborted) throw cancelledError();
      const immediate = await extractDirectOutput(job);
      if (immediate) return { outputs: immediate, predictionId: jobId };
      if (!jobId) throw new Error('Muse Pool /v1/videos returned neither video outputs nor a job id');
      const outcome = await pollJob(job, jobId);
      if (outcome !== 'resubmit') return outcome;
      if (resubmits >= MUSE_POOL_MAX_AUTO_RESUBMITS) throw new Error(musePoolResubmitLimitMessage(jobId));
      await opts.onProgress?.('Muse Accounts restarted before the video job reached the service. Sending it again...');
      clientJobId = `${clientJobId}_r${resubmits + 1}`;
      jobId = clientJobId;
      cancelDispatched = false;
      job = await submitJob(clientJobId);
    }
  } catch (err) {
    if (opts.signal?.aborted) {
      await cancelRemoteJob();
      throw cancelledError();
    }
    if (err instanceof MusePoolEndpointError) throw err;
    if (err instanceof Error) {
      const safe = sanitizeMusePoolErrorDetail(err.message, opts.apiKey);
      throw safe === err.message ? err : new Error(safe);
    }
    throw new Error(sanitizeMusePoolErrorDetail(String(err), opts.apiKey) || 'Muse Pool video generation failed');
  }
}

function musePoolJobErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string') {
    return (error as { code: string }).code;
  }
  return '';
}

export async function generateViaMusePoolImage(
  opts: MusePoolImageGenerationOptions,
): Promise<MusePoolGenerationResult> {
  if (opts.signal?.aborted) throw new Error('Muse Pool image generation cancelled');

  const { rootUrl, v1Url } = normalizeMusePoolEndpoints(opts.baseUrl);
  const { aspectRatio, size } = resolveMusePoolAspectAndSize(opts.aspectRatio, opts.resolution || '1K');
  const requestId = resolveMusePoolRequestId(opts.requestId);
  const payload: Record<string, unknown> = {
    model: opts.model,
    prompt: opts.prompt,
    size,
    aspect_ratio: aspectRatio,
    ...(opts.negativePrompt ? { negative_prompt: opts.negativePrompt } : {}),
    ...(opts.seed !== undefined ? { seed: opts.seed } : {}),
  };

  if (opts.referenceImages?.length) {
    const refs: string[] = [];
    for (let i = 0; i < opts.referenceImages.length; i++) {
      refs.push(await toDataUrl(opts.referenceImages[i], `ref_${i + 1}.png`, opts.resolveMedia, opts.signal));
    }
    payload.reference_images = refs;
  }

  await opts.onProgress?.('Generating image via Muse Pool gateway...');

  // Only a refused connection is retried: the gateway never saw that request.
  // A connection dropped mid-request may already have used quota, so it fails.
  const outage = createMusePoolOutage(opts, opts.signal, opts.onProgress);
  let res: { ok: boolean; status: number; text: string };
  for (;;) {
    try {
      res = await fetchText(
        `${v1Url}/images/generations`,
        { method: 'POST', headers: buildMusePoolHeaders(opts.apiKey, { 'Content-Type': 'application/json' }, requestId), body: JSON.stringify(payload) },
        opts.signal,
        opts.timeoutMs ?? MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS,
      );
      break;
    } catch (err) {
      if (opts.signal?.aborted) throw new Error('Muse Pool image generation cancelled');
      if (classifyMusePoolTransportError(err) === 'refused') {
        const waited = await outage.wait().catch((waitErr: unknown) => {
          if (opts.signal?.aborted) throw new Error('Muse Pool image generation cancelled');
          throw waitErr;
        });
        if (waited) continue;
        throw new Error(musePoolImageUnreachableMessage(outage.windowMs));
      }
      throw new Error(`Muse Pool /v1/images/generations failed: ${sanitizeMusePoolErrorDetail(err instanceof Error ? err.message : String(err), opts.apiKey)}`);
    }
  }

  if (!res.ok) throw formatMusePoolHttpError('Muse Pool /v1/images/generations failed', res.status, res.text, opts.apiKey, requestId);
  const json = parseJsonObject<{ data?: Array<{ b64_json?: string; url?: string }> }>(
    res.text,
    'Muse Pool /v1/images/generations returned invalid JSON',
  );

  const outputs: MusePoolMediaOutput[] = [];
  for (const item of json.data ?? []) {
    if (typeof item.b64_json === 'string' && item.b64_json.trim()) {
      const buffer = Buffer.from(item.b64_json, 'base64');
      if (buffer.byteLength > 0) outputs.push({ buffer, mimeType: inferImageMimeFromBytes(buffer) });
    } else if (typeof item.url === 'string' && item.url.trim()) {
      outputs.push(await downloadBinary(item.url, rootUrl, opts.apiKey, opts.signal, 60_000, 'image/png', 'Muse Pool image download failed', requestId));
    }
  }
  if (!outputs.length) throw new Error('Muse Pool image endpoint returned no images');
  return { outputs };
}
