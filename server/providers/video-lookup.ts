import { setTimeout as delay } from 'node:timers/promises';
import { compatibleFetch, compatHeaders } from './compatible.ts';

const transientCodes = new Set([
  'ECONNABORTED', 'EHOSTUNREACH', 'UND_ERR_CLOSED',
  'ECONNRESET', 'ECONNREFUSED', 'ETIMEDOUT', 'EPIPE', 'EAI_AGAIN', 'ENETUNREACH',
  'UND_ERR_SOCKET', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_HEADERS_TIMEOUT', 'UND_ERR_BODY_TIMEOUT',
]);

function transientLookupFailure(error: unknown) {
  if (!(error instanceof TypeError) || !error.cause) return false;
  const { code, message } = error.cause as { code?: string; message?: string };
  if (code) return transientCodes.has(code);
  if (error.cause instanceof AggregateError) {
    const errors = error.cause.errors;
    return errors.length > 0 && errors.every(item => transientCodes.has(item?.code));
  }
  return /^(?:socket closed|reset|connection reset)$/i.test(message ?? '');
}

// A lookup may retry the same accepted ID. This helper never takes a POST body.
export async function lookupVideoJob<T>(
  url: string, apiKey: string | undefined, signal: AbortSignal, interval: number, timeoutMs: number,
  read: (response: Response) => Promise<T>, once = false, extraHeaders?: Record<string, string>,
): Promise<T> {
  let wait = 0;
  for (;;) {
    signal.throwIfAborted();
    const timeout = AbortSignal.timeout(timeoutMs);
    let retryAfter = 0;
    try {
      const response = await compatibleFetch(url, {
        headers: compatHeaders(apiKey, extraHeaders), redirect: 'manual', signal: AbortSignal.any([signal, timeout]),
      });
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel();
        throw new Error(`Video status redirect refused (HTTP ${response.status}).`);
      }
      if (once || (response.status !== 408 && response.status !== 429 && response.status < 500)) return await read(response);
      retryAfter = Number(response.headers.get('retry-after')) * 1000;
      await response.body?.cancel();
    } catch (error) {
      signal.throwIfAborted();
      if (once || (!timeout.aborted && !transientLookupFailure(error))) throw error;
    }
    wait = Math.min(60_000, Math.max(interval, wait * 2, Number.isFinite(retryAfter) ? retryAfter : 0));
    await delay(wait, undefined, { signal });
  }
}
