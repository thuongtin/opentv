// Time a video job spends in the Muse Accounts queue. A large run hands the
// gateway more jobs than it renders at once, so waiting there must not use up
// the render budget.

/** Longest a video job may wait in the gateway queue before OpenTV gives up. */
export const MUSE_POOL_VIDEO_QUEUE_LIMIT_MS = 6 * 60 * 60_000;

// The gateway reports 5 while a job holds a media slot but waits for an
// account or its page. It reports 10 or more once the job starts uploading.
const WAITING_PROGRESS = 5;

export function isMusePoolJobWaiting(job: { status?: string; progress?: number }): boolean {
  const status = (job.status || 'queued').toLowerCase();
  return status === 'queued' || (status === 'in_progress' && (job.progress ?? 0) <= WAITING_PROGRESS);
}
