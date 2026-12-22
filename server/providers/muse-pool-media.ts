import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { sanitizeProviderErrorMessage } from '../../shared/provider-errors.ts';
import type { MusePoolReconnectOptions } from './muse-pool-reconnect.ts';

export const DEFAULT_MUSE_POOL_URL = 'http://127.0.0.1:8317/v1';

export const MUSE_POOL_ASPECT_RATIOS = ['21:9', '16:9', '4:3', '1:1', '3:4', '9:16'] as const;
export type MusePoolAspectRatio = (typeof MUSE_POOL_ASPECT_RATIOS)[number];
export type MusePoolVideoMode = 'generate' | 'edit' | 'extend';

const ASPECT_RATIO_NUMERIC: ReadonlyArray<{ label: MusePoolAspectRatio; value: number }> = [
  { label: '21:9', value: 21 / 9 },
  { label: '16:9', value: 16 / 9 },
  { label: '4:3', value: 4 / 3 },
  { label: '1:1', value: 1 },
  { label: '3:4', value: 3 / 4 },
  { label: '9:16', value: 9 / 16 },
];

export class MusePoolEndpointError extends TypeError {
  readonly code = 'ERR_INVALID_URL';

  constructor(message: string) {
    super(message);
    this.name = 'MusePoolEndpointError';
  }
}

export interface MusePoolMediaInput {
  buffer: Buffer;
  filename: string;
  mimeType: string;
}

export interface MusePoolMediaOutput {
  buffer: Buffer;
  mimeType: string;
  sourceUrl?: string;
}

export interface MusePoolVideoGenerationOptions extends MusePoolReconnectOptions {
  baseUrl?: string;
  apiKey?: string;
  model: string;
  prompt: string;
  image?: string | Buffer;
  lastImage?: string | Buffer;
  referenceImages?: Array<string | Buffer>;
  referenceVideos?: Array<string | Buffer>;
  mode?: string;
  videoMode?: MusePoolVideoMode;
  duration?: number;
  resolution?: string;
  aspectRatio?: string;
  seed?: number;
  /** Trace id sent as X-Request-Id; invalid or missing values are replaced by a generated one. */
  requestId?: string;
  signal?: AbortSignal;
  pollIntervalMs?: number;
  /** Render budget; time in the gateway queue does not count. */
  timeoutMs?: number;
  /** Longest wait in the gateway queue. Defaults to MUSE_POOL_VIDEO_QUEUE_LIMIT_MS. */
  queueTimeoutMs?: number;
  onProgress?: (status: string) => void | Promise<void>;
  resolveMedia: (
    input: string | Buffer,
    fallbackName: string,
    signal?: AbortSignal,
  ) => Promise<MusePoolMediaInput>;
}

export interface MusePoolImageGenerationOptions extends MusePoolReconnectOptions {
  baseUrl?: string;
  apiKey?: string;
  model: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio?: string;
  resolution?: string;
  referenceImages?: Array<string | Buffer>;
  seed?: number;
  /** Trace id sent as X-Request-Id; invalid or missing values are replaced by a generated one. */
  requestId?: string;
  signal?: AbortSignal;
  /** Overrides MUSE_POOL_IMAGE_REQUEST_TIMEOUT_MS for the synchronous generation request. */
  timeoutMs?: number;
  onProgress?: (status: string) => void | Promise<void>;
  resolveMedia: (
    input: string | Buffer,
    fallbackName: string,
    signal?: AbortSignal,
  ) => Promise<MusePoolMediaInput>;
}

export interface MusePoolGenerationResult {
  outputs: MusePoolMediaOutput[];
  predictionId?: string;
}

export interface MusePoolVideoJobResponse {
  id?: string;
  status?: string;
  progress?: number;
  url?: string;
  video_url?: string;
  output_url?: string;
  outputs?: string[];
  data?: Array<{ url?: string; b64_json?: string }>;
  error?: unknown;
}

export interface ManagedSignal {
  signal: AbortSignal;
  cleanup: () => void;
}

export function createRequestSignal(userSignal: AbortSignal | undefined, timeoutMs: number): ManagedSignal {
  const controller = new AbortController();
  const onAbort = () => controller.abort(userSignal?.reason ?? new DOMException('Aborted', 'AbortError'));
  if (userSignal) {
    if (userSignal.aborted) {
      onAbort();
      return { signal: controller.signal, cleanup: () => undefined };
    }
    userSignal.addEventListener('abort', onAbort, { once: true });
  }
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  timer.unref?.();
  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      userSignal?.removeEventListener('abort', onAbort);
    },
  };
}

// Same charset the Muse Pool gateway accepts for X-Request-Id; anything else is
// replaced there by a generated id, which would break the join with OpenTV logs.
export const MUSE_POOL_REQUEST_ID_RE = /^[A-Za-z0-9._:-]{1,128}$/;

// One id per OpenTV generation: create, poll, download and cancel calls share it,
// so the gateway log and the Job Journal record can be joined with the OpenTV error.
export function resolveMusePoolRequestId(requested?: unknown): string {
  const trimmed = typeof requested === 'string' ? requested.trim() : '';
  return MUSE_POOL_REQUEST_ID_RE.test(trimmed) ? trimmed : `opentv_${randomUUID().replace(/-/g, '')}`;
}

export function buildMusePoolHeaders(
  apiKey?: string,
  extra: Record<string, string> = {},
  requestId?: string,
): Record<string, string> {
  const headers: Record<string, string> = { 'User-Agent': 'OpenTV/1.0', ...extra };
  const token = apiKey?.trim();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (requestId && MUSE_POOL_REQUEST_ID_RE.test(requestId)) headers['X-Request-Id'] = requestId;
  return headers;
}

export function sanitizeMusePoolErrorDetail(raw: string, apiKey?: string): string {
  let out = raw;
  const secret = apiKey?.trim();
  if (secret) {
    out = out.split(secret).join('[redacted]');
    const encoded = encodeURIComponent(secret);
    if (encoded && encoded !== secret) out = out.split(encoded).join('[redacted]');
    const b64 = Buffer.from(secret, 'utf8').toString('base64');
    if (b64 && b64 !== secret) out = out.split(b64).join('[redacted]');
  }
  out = sanitizeProviderErrorMessage(out, secret);
  return out.replace(/[\x00-\x1f\x7f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 240);
}

export function formatMusePoolHttpError(
  context: string,
  status: number,
  rawBody: string,
  apiKey?: string,
  requestId?: string,
): Error {
  const detail = sanitizeMusePoolErrorDetail(rawBody, apiKey);
  // The id goes before the detail because the detail is truncated to 240 characters.
  const label = requestId ? `${context} (HTTP ${status}, request ${requestId})` : `${context} (HTTP ${status})`;
  return new Error(detail ? `${label}: ${detail}` : label);
}

export function parseJsonObject<T>(text: string, errorMessage: string): T {
  try {
    const parsed = JSON.parse(text) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('non-object');
    return parsed as T;
  } catch {
    throw new Error(errorMessage);
  }
}

export function normalizeMusePoolLoopbackUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new MusePoolEndpointError('Invalid Muse Pool gateway URL.');
  }
  if (parsed.protocol !== 'http:') {
    throw new MusePoolEndpointError('Muse Pool gateway URL must use http:// on loopback.');
  }
  if (parsed.username || parsed.password) {
    throw new MusePoolEndpointError('Muse Pool gateway URL must not contain embedded credentials.');
  }
  const host = parsed.hostname.toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost' && host !== '[::1]' && host !== '::1') {
    throw new MusePoolEndpointError('Muse Pool gateway URL must target a local loopback address.');
  }
  parsed.hostname = '127.0.0.1';
  return parsed.href;
}

export function normalizeMusePoolEndpoints(baseUrl?: string): {
  rootUrl: string;
  v1Url: string;
  port: string;
} {
  const normalized = normalizeMusePoolLoopbackUrl(baseUrl?.trim() || DEFAULT_MUSE_POOL_URL).replace(/\/+$/, '');
  const parsed = new URL(normalized);
  const port = parsed.port || '80';
  return /\/v1$/i.test(normalized)
    ? { rootUrl: normalized.slice(0, -3), v1Url: normalized, port }
    : { rootUrl: normalized, v1Url: `${normalized}/v1`, port };
}

export function resolveSameOriginMusePoolUrl(rawAssetUrl: string, gatewayRootUrl: string): string {
  const gateway = new URL(normalizeMusePoolLoopbackUrl(gatewayRootUrl));
  const gatewayPort = gateway.port || '80';
  const baseWithSlash = `${gateway.href.replace(/\/+$/, '')}/`;
  let candidate: URL;
  try {
    candidate = new URL(rawAssetUrl.trim(), baseWithSlash);
  } catch {
    throw new MusePoolEndpointError('Invalid Muse Pool asset URL.');
  }
  const normalized = new URL(normalizeMusePoolLoopbackUrl(candidate.href));
  const assetPort = normalized.port || '80';
  if (normalized.hostname !== '127.0.0.1' || assetPort !== gatewayPort) {
    throw new MusePoolEndpointError('Muse Pool asset URL must match the configured loopback gateway port.');
  }
  return normalized.href;
}

export function normalizeMusePoolTextBaseUrl(baseUrl: string): string {
  return normalizeMusePoolEndpoints(baseUrl).v1Url;
}

export function extractMusePoolVideoRequestExtras(req: {
  video?: string | Buffer;
  extraParams?: Record<string, unknown>;
}): { referenceVideos?: Array<string | Buffer>; videoMode?: MusePoolVideoMode } {
  const extraRefs = Array.isArray(req.extraParams?.reference_videos)
    ? req.extraParams.reference_videos.filter((v): v is string | Buffer => typeof v === 'string' || Buffer.isBuffer(v))
    : [];
  const referenceVideos = [...(req.video ? [req.video] : []), ...extraRefs];
  const rawMode = typeof req.extraParams?.video_mode === 'string' ? req.extraParams.video_mode : undefined;
  const videoMode = rawMode === 'generate' || rawMode === 'edit' || rawMode === 'extend' ? rawMode : undefined;
  return {
    ...(referenceVideos.length ? { referenceVideos } : {}),
    ...(videoMode ? { videoMode } : {}),
  };
}

export function clampMusePoolDuration(duration?: number): number {
  if (duration === undefined || Number.isNaN(duration)) return 5;
  return Math.min(30, Math.max(4, Math.round(duration)));
}

export function resolveMusePoolVideoMode(videoMode?: string, mode?: string): MusePoolVideoMode {
  for (const raw of [videoMode, mode]) {
    const normalized = raw?.trim().toLowerCase();
    if (!normalized) continue;
    if (normalized === 'extend' || normalized === 'video-extend') return 'extend';
    if (normalized === 'edit' || normalized === 'video-edit' || normalized === 'video-to-video') return 'edit';
    if (normalized === 'generate') return 'generate';
  }
  return 'generate';
}

function snapNumericRatio(ratio: number): MusePoolAspectRatio {
  if (!Number.isFinite(ratio) || ratio <= 0) return '16:9';
  const logRatio = Math.log(ratio);
  let best: MusePoolAspectRatio = '16:9';
  let bestDist = Infinity;
  for (const entry of ASPECT_RATIO_NUMERIC) {
    const dist = Math.abs(logRatio - Math.log(entry.value));
    if (dist < bestDist) {
      bestDist = dist;
      best = entry.label;
    }
  }
  return best;
}

export function resolveMusePoolAspectAndSize(
  aspectRatio?: string,
  resolution?: string,
): { aspectRatio: MusePoolAspectRatio; size: string; width: number; height: number } {
  const trimmed = aspectRatio?.trim() || '';
  let canonical: MusePoolAspectRatio = '16:9';
  if ((MUSE_POOL_ASPECT_RATIOS as readonly string[]).includes(trimmed)) {
    canonical = trimmed as MusePoolAspectRatio;
  } else if (trimmed && trimmed.toLowerCase() !== 'auto') {
    const pair = /^(\d+(?:\.\d+)?)\s*[x×:]\s*(\d+(?:\.\d+)?)$/i.exec(trimmed);
    if (pair) {
      const a = Number(pair[1]);
      const b = Number(pair[2]);
      if (a > 0 && b > 0) canonical = snapNumericRatio(a / b);
    }
  }

  const resLower = resolution?.trim().toLowerCase();
  const shortSide =
    resLower === '480p' ? 480 : resLower === '1080p' ? 1080 : resLower === '1k' ? 1024 : resLower === '2k' ? 1440 : 720;
  const round16 = (n: number) => Math.max(256, Math.round(n / 16) * 16);

  const dims: Record<MusePoolAspectRatio, [number, number]> = {
    '21:9': [round16((shortSide * 21) / 9), round16(shortSide)],
    '16:9': [round16((shortSide * 16) / 9), round16(shortSide)],
    '4:3': [round16((shortSide * 4) / 3), round16(shortSide)],
    '1:1': [round16(shortSide), round16(shortSide)],
    '3:4': [round16(shortSide), round16((shortSide * 4) / 3)],
    '9:16': [round16(shortSide), round16((shortSide * 16) / 9)],
  };
  const [width, height] = dims[canonical];
  return { aspectRatio: canonical, size: `${width}x${height}`, width, height };
}

export async function toDataUrl(
  input: string | Buffer,
  fallbackName: string,
  resolveMedia: MusePoolVideoGenerationOptions['resolveMedia'],
  signal?: AbortSignal,
): Promise<string> {
  const resolved = await resolveMedia(input, fallbackName, signal);
  return `data:${resolved.mimeType};base64,${resolved.buffer.toString('base64')}`;
}

export async function resolveVideoReference(input: string | Buffer): Promise<string> {
  if (Buffer.isBuffer(input)) return `data:video/mp4;base64,${input.toString('base64')}`;
  const trimmed = input.trim();
  if (/^data:/i.test(trimmed) || /^https?:\/\//i.test(trimmed)) return trimmed;
  const buf = await readFile(trimmed);
  const ext = path.extname(trimmed).toLowerCase();
  const mimeType = ext === '.webm' ? 'video/webm' : ext === '.mov' ? 'video/quicktime' : 'video/mp4';
  return `data:${mimeType};base64,${buf.toString('base64')}`;
}

export function inferImageMimeFromBytes(buffer: Buffer, fallback = 'image/png'): string {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 12 && buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  if (buffer.length >= 4 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png';
  return fallback;
}

function readFiniteCount(obj: Record<string, unknown> | undefined, keys: readonly string[]): number | undefined {
  if (!obj) return undefined;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) return Math.round(val);
  }
  return undefined;
}

function asRecord(val: unknown): Record<string, unknown> | undefined {
  return val && typeof val === 'object' && !Array.isArray(val) ? (val as Record<string, unknown>) : undefined;
}

export function summarizePoolStatus(raw: Record<string, unknown>): { summary: string; reportedModels?: number } {
  const poolObj = asRecord(raw.pool);
  const accountsObj = asRecord(raw.accounts);
  const jobsObj = asRecord(raw.jobs);

  let ready =
    readFiniteCount(raw, ['ready_accounts', 'readyAccounts', 'available_accounts', 'availableAccounts', 'ready', 'available']) ??
    readFiniteCount(poolObj, ['ready_accounts', 'readyAccounts', 'available_accounts', 'ready', 'available']) ??
    readFiniteCount(accountsObj, ['ready', 'available', 'active']);
  let cooldown =
    readFiniteCount(raw, ['cooldown_accounts', 'cooldownAccounts', 'cooling_down', 'cooldown']) ??
    readFiniteCount(poolObj, ['cooldown_accounts', 'cooldownAccounts', 'cooling_down', 'cooldown']) ??
    readFiniteCount(accountsObj, ['cooldown', 'cooling_down', 'coolingDown']);
  const running =
    readFiniteCount(raw, ['running_jobs', 'runningJobs', 'active_jobs', 'activeJobs', 'in_flight', 'inFlight']) ??
    readFiniteCount(poolObj, ['running_jobs', 'runningJobs', 'active_jobs', 'activeJobs', 'in_flight']) ??
    readFiniteCount(jobsObj, ['running', 'active', 'in_flight', 'inFlight']);

  if ((ready === undefined || cooldown === undefined) && Array.isArray(raw.accounts)) {
    let arrayReady = 0;
    let arrayCooldown = 0;
    for (const item of raw.accounts) {
      const rec = asRecord(item);
      if (!rec) continue;
      const st = String(rec.status ?? '').toLowerCase();
      if (st === 'ready' || st === 'available' || st === 'healthy' || st === 'idle') arrayReady += 1;
      else if (st === 'cooldown' || st === 'cooling_down' || st === 'rate_limited') arrayCooldown += 1;
    }
    ready ??= arrayReady;
    cooldown ??= arrayCooldown;
  }

  const reportedModels = Array.isArray(raw.models)
    ? raw.models.length
    : readFiniteCount(raw, ['model_count', 'modelCount']);
  const parts: string[] = [];
  if (ready !== undefined) parts.push(`${ready} ready`);
  if (cooldown !== undefined) parts.push(`${cooldown} cooldown`);
  if (running !== undefined) parts.push(`${running} running jobs`);
  return {
    summary: parts.length ? `Connected to Muse Pool gateway (${parts.join(', ')})` : 'Connected to Muse Pool gateway',
    reportedModels,
  };
}
