import { FIXED_WORKFLOW_CONCURRENCY } from '../../shared/workflow-concurrency.ts';

/**
 * Runs `nodes` in order with at most `limit` at once. Editor nodes render with
 * FFmpeg on this computer, so they keep a fixed cap; the nodes behind them do
 * not wait for it. `stopped` is read before each start: running nodes finish,
 * the others are never started.
 */
export async function runNodePool<T extends { type: string }>(
  nodes: readonly T[],
  limit: number,
  stopped: () => boolean,
  run: (node: T) => Promise<void>,
): Promise<void> {
  const waiting = [...nodes];
  let editors = 0;
  const worker = async () => {
    while (!stopped()) {
      const index = waiting.findIndex(node => node.type !== 'editor' || editors < FIXED_WORKFLOW_CONCURRENCY);
      // Only capped editor nodes are left: the workers rendering now take them.
      if (index < 0) return;
      const [node] = waiting.splice(index, 1);
      if (node.type !== 'editor') {
        await run(node);
        continue;
      }
      editors += 1;
      try {
        await run(node);
      } finally {
        editors -= 1;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, waiting.length) }, worker));
}
