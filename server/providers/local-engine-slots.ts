import { FIXED_WORKFLOW_CONCURRENCY } from '../../shared/workflow-concurrency.ts';
import { reserveH3 } from '../storage-maintenance.ts';

/** FIFO slots. `acquire` resolves with an idempotent release function. */
export function createSlots(limit: number) {
  let active = 0;
  const waiting: Array<() => void> = [];
  const take = () => {
    active += 1;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      active -= 1;
      waiting.shift()?.();
    };
  };
  return {
    async acquire(signal?: AbortSignal): Promise<() => void> {
      signal?.throwIfAborted();
      if (active < limit) return take();
      return new Promise((resolve, reject) => {
        const start = () => {
          signal?.removeEventListener('abort', cancel);
          resolve(take());
        };
        const cancel = () => {
          waiting.splice(waiting.indexOf(start), 1);
          reject(signal?.reason);
        };
        waiting.push(start);
        signal?.addEventListener('abort', cancel, { once: true });
      });
    },
  };
}

// Each H3 video is a model process on this computer.
const h3Slots = createSlots(FIXED_WORKFLOW_CONCURRENCY);

/** Waits for a local H3 slot, then takes the usual activity lease. */
export async function reserveH3Run(signal?: AbortSignal): Promise<() => Promise<void>> {
  const freeSlot = await h3Slots.acquire(signal);
  try {
    const release = await reserveH3('use');
    return () => release().finally(freeSlot);
  } catch (error) {
    freeSlot();
    throw error;
  }
}
