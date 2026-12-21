// Pure helpers shared by the server and the settings UI for the Muse Pool provider.

const LOCAL_VIDEO_ENGINES = new Set(['freevideo', 'comfyui', 'sglang', 'tela', 'h3c', 'h3-ncnn', 'muse-pool']);

function readNote(notes: string | undefined, key: string) {
  for (const part of (notes || '').split(/[;\n]+/)) {
    const eq = part.indexOf('=');
    if (eq > 0 && part.slice(0, eq).trim().toLowerCase() === key) return part.slice(eq + 1).trim().toLowerCase();
  }
  return undefined;
}

/** Mirrors the muse-pool branch of detectLocalVideoEngine so the UI picks the same engine as the server. */
export function isMusePoolProvider(provider: { id?: string; kind?: string; notes?: string } | null | undefined) {
  if (!provider || (provider.kind !== undefined && provider.kind !== 'local-video')) return false;
  const engine = readNote(provider.notes, 'engine');
  if (engine && LOCAL_VIDEO_ENGINES.has(engine)) return engine === 'muse-pool';
  return provider.id?.trim().toLowerCase() === 'muse-pool' ||
    readNote(provider.notes, 'provider') === 'muse-pool' ||
    (provider.notes || '').toLowerCase().includes('muse-pool');
}

export type MusePoolStatusError = 'unreachable' | 'unauthorized' | 'http' | 'invalid' | 'not-found';

/** Counts only. Account labels, ids and lease details never leave the server. */
export interface MusePoolStatusSnapshot {
  ok: boolean;
  /** host:port of the gateway, never credentials or paths. */
  gateway?: string;
  error?: MusePoolStatusError;
  httpStatus?: number;
  readyAccounts?: number;
  totalAccounts?: number;
  cooldownAccounts?: number;
  runningJobs?: number;
  maxConcurrency?: number;
  paused?: boolean;
  latencyMs?: number;
}

function count(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.floor(value) : undefined;
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function summarizeMusePoolStatus(raw: unknown): Omit<MusePoolStatusSnapshot, 'ok' | 'gateway' | 'latencyMs'> {
  const top = record(raw);
  const pool = record(top.pool);
  const pick = (key: string) => count(pool[key]) ?? count(top[key]);
  return {
    readyAccounts: pick('ready_accounts'),
    totalAccounts: pick('total_accounts') ?? (Array.isArray(top.accounts) ? top.accounts.length : undefined),
    cooldownAccounts: pick('cooldown_accounts'),
    runningJobs: pick('running_jobs'),
    maxConcurrency: pick('max_media_concurrency'),
    ...(typeof pool.paused === 'boolean' ? { paused: pool.paused } : {}),
  };
}
