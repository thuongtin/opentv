// Fork-only limits for one workflow run (upstream clamps every run to 4). See
// docs/MUSE-POOL-LOCAL.md, section 4 "Run several jobs at once".

/** Jobs a run starts at once when the caller does not choose. Same as upstream. */
export const DEFAULT_WORKFLOW_CONCURRENCY = 3;
/** Highest level a caller can choose. Matches the media ceiling in Muse Accounts. */
export const MAX_WORKFLOW_CONCURRENCY = 100;
/** Work that must not grow with the chosen level keeps upstream's old maximum. */
export const FIXED_WORKFLOW_CONCURRENCY = 4;

export const WORKFLOW_CONCURRENCY_HINT =
  `Nodes to run at once, 1-${MAX_WORKFLOW_CONCURRENCY}, default ${DEFAULT_WORKFLOW_CONCURRENCY}. ` +
  `Go above ${FIXED_WORKFLOW_CONCURRENCY} only for providers with their own queue, such as muse-pool; others may reject the extra requests.`;

export function resolveWorkflowConcurrency(requested?: number): number {
  if (requested === undefined || !Number.isInteger(requested)) return DEFAULT_WORKFLOW_CONCURRENCY;
  return Math.max(1, Math.min(MAX_WORKFLOW_CONCURRENCY, requested));
}
