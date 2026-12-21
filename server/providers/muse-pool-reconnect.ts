import { randomBytes } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

// Recovery rules for the Muse Accounts gateway going away mid-request (the app
// quits, restarts or turns the gateway off). They never spend quota twice:
// - a request whose TCP connect was refused never reached the gateway, and a
//   POST /v1/videos answered 503 created no job, so both are sent again after
//   the gateway is back;
// - a dropped connection after the request was sent is uncertain, so the job is
//   looked up by the job_id we chose and resumed, never sent again blindly;
// - a job the gateway no longer knows after a restart is reported, not resent,
//   unless the gateway says it never reached the upstream service.

export const MUSE_POOL_RECONNECT_WINDOW_MS = 10 * 60_000;
export const MUSE_POOL_RECONNECT_BASE_DELAY_MS = 1_000;
export const MUSE_POOL_RECONNECT_MAX_DELAY_MS = 15_000;
export const MUSE_POOL_RECONNECT_PROGRESS = 'Waiting for Muse Accounts to reconnect. Keep Muse Accounts open...';
/** Gateway statuses that mean "starting, paused or briefly unavailable". */
export const MUSE_POOL_TRANSIENT_HTTP_STATUSES: ReadonlySet<number> = new Set([502, 503, 504]);
/** Failed-job error codes that prove the job never reached the upstream service. */
export const MUSE_POOL_NOT_SUBMITTED_ERROR_CODES: ReadonlySet<string> = new Set(['INTERRUPTED_BEFORE_SUBMIT']);
/** Automatic resubmissions allowed per generation, only for not-submitted jobs. */
export const MUSE_POOL_MAX_AUTO_RESUBMITS = 1;

export interface MusePoolReconnectOptions {
  /** How long to keep waiting for the gateway after it goes away. */
  reconnectWindowMs?: number;
  reconnectBaseDelayMs?: number;
  reconnectMaxDelayMs?: number;
  /** Random source for backoff jitter, in [0, 1). */
  random?: () => number;
}

/**
 * `refused`: the connection was never opened, so the gateway did not see the request.
 * `dropped`: the connection failed after it opened; the gateway may have acted on it.
 */
export type MusePoolTransportFailure = 'refused' | 'dropped';

const REFUSED_CODES = new Set(['ECONNREFUSED']);
// Node reports "socket hang up" with code ECONNRESET.
const DROPPED_CODES = new Set(['ECONNRESET', 'EPIPE', 'ECONNABORTED', 'ETIMEDOUT', 'UND_ERR_SOCKET']);

/** Codes and error names along the cause chain, outermost first. */
function causeChain(err: unknown): { codes: string[]; names: string[] } {
  const codes: string[] = [];
  const names: string[] = [];
  for (let cur: unknown = err, depth = 0; cur && typeof cur === 'object' && depth < 4; depth++) {
    const { code, name, cause } = cur as { code?: unknown; name?: unknown; cause?: unknown };
    if (typeof code === 'string' && code) codes.push(code);
    if (typeof name === 'string' && name) names.push(name);
    cur = cause;
  }
  return { codes, names };
}

/**
 * Classify a network error from the gateway; `null` means it is not a transport failure.
 * node:http wraps a signal abort as `AbortError` (code `ABORT_ERR`) with the signal's
 * reason as its cause, so a request timeout arrives as a `TimeoutError` cause. A plain
 * user cancellation has no such cause and stays unclassified.
 */
export function classifyMusePoolTransportError(err: unknown): MusePoolTransportFailure | null {
  const { codes, names } = causeChain(err);
  if (codes.some((code) => REFUSED_CODES.has(code))) return 'refused';
  if (codes.some((code) => DROPPED_CODES.has(code))) return 'dropped';
  if (names.includes('TimeoutError')) return 'dropped';
  return null;
}

/** Exponential backoff with equal jitter: a value in [ceiling / 2, ceiling]. */
export function musePoolReconnectDelayMs(
  attempt: number,
  random: () => number = Math.random,
  baseDelayMs = MUSE_POOL_RECONNECT_BASE_DELAY_MS,
  maxDelayMs = MUSE_POOL_RECONNECT_MAX_DELAY_MS,
): number {
  const base = Math.max(1, baseDelayMs);
  const ceiling = Math.max(base, Math.min(maxDelayMs, base * 2 ** Math.min(Math.max(0, attempt), 30)));
  const r = Math.min(1, Math.max(0, random()));
  return Math.round(ceiling / 2 + (r * ceiling) / 2);
}

/** Client-chosen job id: the gateway deduplicates POST /v1/videos on it. */
export function createMusePoolClientJobId(): string {
  return `otvjob_${randomBytes(12).toString('hex')}`;
}

export function formatMusePoolWait(ms: number): string {
  const minutes = Math.round(ms / 60_000);
  if (minutes >= 1) return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  const seconds = Math.max(1, Math.round(ms / 1000));
  return seconds === 1 ? '1 second' : `${seconds} seconds`;
}

export interface MusePoolOutage {
  /** True while an outage is being waited out. */
  readonly active: boolean;
  /** Wait before the next try; resolves false once the window is used up. */
  wait(): Promise<boolean>;
  /** End the outage; returns how long it lasted. */
  reset(): number;
  readonly windowMs: number;
}

export function createMusePoolOutage(
  opts: MusePoolReconnectOptions,
  signal: AbortSignal | undefined,
  onProgress: ((status: string) => void | Promise<void>) | undefined,
): MusePoolOutage {
  const windowMs = Math.max(0, opts.reconnectWindowMs ?? MUSE_POOL_RECONNECT_WINDOW_MS);
  let startedAt: number | null = null;
  let attempt = 0;
  return {
    get active() {
      return startedAt !== null;
    },
    windowMs,
    async wait() {
      const now = Date.now();
      if (startedAt === null) startedAt = now;
      const remaining = startedAt + windowMs - now;
      if (remaining <= 0) return false;
      const pause = Math.min(
        remaining,
        musePoolReconnectDelayMs(attempt++, opts.random, opts.reconnectBaseDelayMs, opts.reconnectMaxDelayMs),
      );
      await onProgress?.(MUSE_POOL_RECONNECT_PROGRESS);
      await delay(pause, undefined, { signal });
      return true;
    },
    reset() {
      if (startedAt === null) return 0;
      const lasted = Date.now() - startedAt;
      startedAt = null;
      attempt = 0;
      return lasted;
    },
  };
}

const RERUN_HINT = 'Run the node again to retry.';
const QUOTA_NOTE = 'It was not sent again, since the first request may already have used quota.';

export function musePoolSubmitUnreachableMessage(windowMs: number): string {
  return `Muse Accounts was not reachable for ${formatMusePoolWait(windowMs)}, so the video job was not sent. Open Muse Accounts, then run the node again.`;
}

export function musePoolImageUnreachableMessage(windowMs: number): string {
  return `Muse Accounts was not reachable for ${formatMusePoolWait(windowMs)}, so the image request was not sent. Open Muse Accounts, then run the node again.`;
}

export function musePoolPollUnreachableMessage(jobId: string, windowMs: number): string {
  return `Muse Accounts did not come back within ${formatMusePoolWait(windowMs)} while video job ${jobId} was rendering. ${QUOTA_NOTE} ${RERUN_HINT}`;
}

export function musePoolJobLostMessage(jobId: string): string {
  return `Muse Accounts restarted and no longer has video job ${jobId}. ${QUOTA_NOTE} ${RERUN_HINT}`;
}

export function musePoolJobStoppedMessage(jobId: string): string {
  return `Muse Accounts stopped video job ${jobId} (the app quit or its gateway was turned off). ${QUOTA_NOTE} ${RERUN_HINT}`;
}

export function musePoolSubmitUncertainMessage(): string {
  return `The connection to Muse Accounts dropped while sending the video job, and Muse Accounts has no record of it. ${QUOTA_NOTE} ${RERUN_HINT}`;
}

export function musePoolResubmitLimitMessage(jobId: string): string {
  return `Muse Accounts could not start video job ${jobId} again after a restart. ${RERUN_HINT}`;
}
