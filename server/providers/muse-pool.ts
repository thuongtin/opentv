import { setTimeout as delay } from 'node:timers/promises';
import type { ProviderConfig, ProviderTestResult } from '../../shared/types.ts';
import { buildProviderConnectionFailure, extractSafeEndpointTarget } from '../../shared/provider-errors.ts';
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
// image generation up to 240 s, plus any time spent waiting for a free account.
// A shorter client timeout aborts jobs the gateway is still running.
export const MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS = 6 * 60_000;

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

  let createRes: { ok: boolean; status: number; text: string };
  try {
    createRes = await fetchText(
      videosUrl,
      { method: 'POST', headers: buildMusePoolHeaders(opts.apiKey, { 'Content-Type': 'application/json' }, requestId), body: JSON.stringify(payload) },
      opts.signal,
      60_000,
    );
  } catch (err) {
    if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');
    throw new Error(`Muse Pool /v1/videos request failed: ${sanitizeMusePoolErrorDetail(err instanceof Error ? err.message : String(err), opts.apiKey)}`);
  }

  if (!createRes.ok) throw formatMusePoolHttpError('Muse Pool /v1/videos failed', createRes.status, createRes.text, opts.apiKey, requestId);
  let job = parseJsonObject<MusePoolVideoJobResponse>(createRes.text, 'Muse Pool /v1/videos returned invalid JSON');
  const jobId = typeof job.id === 'string' && job.id.trim() ? job.id.trim() : undefined;
  let cancelDispatched = false;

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

  try {
    if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');
    const immediate = await extractDirectOutput(job);
    if (immediate) return { outputs: immediate, predictionId: jobId };
    if (!jobId) throw new Error('Muse Pool /v1/videos returned neither video outputs nor a job id');

    const deadline = Date.now() + (opts.timeoutMs ?? 15 * 60_000);
    let pollDelayMs = Math.max(5, opts.pollIntervalMs ?? 250);
    const maxPollDelayMs = opts.pollIntervalMs !== undefined ? Math.max(5, opts.pollIntervalMs) : 1_500;

    while (Date.now() < deadline) {
      if (opts.signal?.aborted) throw new Error('Muse Pool video generation cancelled');
      const status = (job.status || '').toLowerCase();
      if (status === 'failed' || status === 'error' || status === 'cancelled' || status === 'canceled') {
        const rawErr = typeof job.error === 'string' ? job.error : job.error !== undefined ? JSON.stringify(job.error) : status;
        const safeDetail = sanitizeMusePoolErrorDetail(rawErr, opts.apiKey);
        throw new Error(safeDetail ? `Muse Pool video job ${jobId} failed: ${safeDetail}` : `Muse Pool video job ${jobId} failed (${status})`);
      }
      if (status === 'completed' || status === 'succeeded' || status === 'done') {
        const direct = await extractDirectOutput(job);
        if (direct) return { outputs: direct, predictionId: jobId };
        const contentUrl = `${videosUrl}/${encodeURIComponent(jobId)}/content`;
        return {
          outputs: [await downloadBinary(contentUrl, rootUrl, opts.apiKey, opts.signal, 120_000, 'video/mp4', 'Muse Pool video download failed', requestId)],
          predictionId: jobId,
        };
      }

      const pct = typeof job.progress === 'number' && Number.isFinite(job.progress) ? ` ${Math.round(job.progress)}%` : '';
      await opts.onProgress?.(`Muse Pool rendering${pct} (${job.status || 'queued'})...`);
      await delay(pollDelayMs, undefined, { signal: opts.signal });
      pollDelayMs = Math.min(maxPollDelayMs, Math.round(pollDelayMs * 1.5));

      const pollRes = await fetchText(
        `${videosUrl}/${encodeURIComponent(jobId)}`,
        { method: 'GET', headers: buildMusePoolHeaders(opts.apiKey, { Accept: 'application/json' }, requestId) },
        opts.signal,
        15_000,
      );
      if (!pollRes.ok) throw formatMusePoolHttpError('Muse Pool video poll failed', pollRes.status, pollRes.text, opts.apiKey, requestId);
      job = parseJsonObject<MusePoolVideoJobResponse>(pollRes.text, `Muse Pool video poll returned invalid JSON for job ${jobId}`);
    }
    throw new Error(`Muse Pool video job ${jobId} timed out`);
  } catch (err) {
    if (opts.signal?.aborted) {
      await cancelRemoteJob();
      throw new Error('Muse Pool video generation cancelled');
    }
    if (err instanceof MusePoolEndpointError) throw err;
    if (err instanceof Error) {
      const safe = sanitizeMusePoolErrorDetail(err.message, opts.apiKey);
      throw safe === err.message ? err : new Error(safe);
    }
    throw new Error(sanitizeMusePoolErrorDetail(String(err), opts.apiKey) || 'Muse Pool video generation failed');
  }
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

  let res: { ok: boolean; status: number; text: string };
  try {
    res = await fetchText(
      `${v1Url}/images/generations`,
      { method: 'POST', headers: buildMusePoolHeaders(opts.apiKey, { 'Content-Type': 'application/json' }, requestId), body: JSON.stringify(payload) },
      opts.signal,
      opts.timeoutMs ?? MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS,
    );
  } catch (err) {
    if (opts.signal?.aborted) throw new Error('Muse Pool image generation cancelled');
    throw new Error(`Muse Pool /v1/images/generations failed: ${sanitizeMusePoolErrorDetail(err instanceof Error ? err.message : String(err), opts.apiKey)}`);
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
