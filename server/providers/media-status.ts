import type { MediaLimit } from '../../shared/media-limit.ts';

// AMR reports `status: running, phase: needs_reconciliation` when it could not confirm
// the submission. The task may still finish later, but it is not live progress.
export const NEEDS_RECONCILIATION = 'needs_reconciliation';
export function isUnconfirmedVideoTask(task: Record<string, unknown> | null | undefined): boolean {
  return String(task?.phase ?? '').toLowerCase() === NEEDS_RECONCILIATION;
}

export function mediaLimitCode(body: string): MediaLimit {
  try {
    const data = JSON.parse(body);
    const code = data?.error?.code ?? data?.code ?? data?.error;
    if (code === 'video_concurrency_limit_exceeded' || code === 'tier_limit_exceeded') {
      return code;
    }
  } catch {
    // fail-open: a non-JSON 429 still carries the generic rate limit.
  }
  return 'rate_limited';
}
