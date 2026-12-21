import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { renameWithRetry } from '../rename-with-retry.ts';
import { withProviderConfigLock } from './config-lock.ts';
import { readConfigBytes, writePrivateConfig } from './private-config.ts';

export const unknownOrder = 'Submission unconfirmed. Check Runway before starting a new task.';
export class RejectedSubmission extends Error {}

const validId = (id: string) => /^[a-zA-Z0-9_-]{1,128}$/.test(id);
const released = 'released!';
type Receipt = { file: string; legacy: string };

export function receiptPath(config: string, order: string, key: string): Receipt {
  const digest = createHash('sha256').update(JSON.stringify([order, key.trim()])).digest('hex');
  const dir = path.join(path.dirname(config), 'runway-orders');
  return { file: path.join(dir, digest), legacy: path.join(dir, order) };
}

// Lock the order across sidecars. Move pre-key receipts once so an upgrade
// cannot silently resubmit an accepted or uncertain task.
async function locked<T>({ file, legacy }: Receipt,
  work: (current: string | undefined, save: (value: string) => Promise<void>, assertLocked: () => void) => Promise<T>) {
  const storageError = new Error('Unable to access the saved Runway order.');
  // Allow about 80 seconds for a competing sidecar's 60-second POST and atomic writes.
  const result = await withProviderConfigLock(legacy, async assertLocked => {
    let value = (await readConfigBytes(file))?.toString();
    if (value === undefined) {
      value = (await readConfigBytes(legacy))?.toString();
      if (value !== undefined) await renameWithRetry(legacy, file, { assertLocked });
    }
    // Atomic replacement retries Windows sharing errors. Use a marker to release
    // the reservation without unlinking an open file.
    const save = (next: string) => writePrivateConfig(file, next, true, assertLocked).catch(() => { throw storageError; });
    if (value === '') {
      value = '?' + randomUUID();
      await save(value);
    }
    try {
      return { value: await work(value === released ? undefined : value, save, assertLocked) };
    } catch (error) {
      return { error };
    }
  }, 400).catch(() => { throw storageError; });
  if ('error' in result) throw result.error;
  return result.value;
}

// Accepted IDs stay queryable. Only an observed completion or an expired lookup
// adds a one-use option to replace that exact task.
function readOrder(value?: string): { id?: string; retry?: string } {
  if (value === undefined) return {};
  if (validId(value)) return { id: value };
  if (/^\?[a-f0-9-]{36}$/.test(value)) return { retry: value };
  const match = /^(![a-f0-9-]{36}):([a-zA-Z0-9_-]{1,128})$/.exec(value);
  if (match) return { id: match[2], retry: match[1] };
  throw new Error(unknownOrder);
}

export function reviewRetry(receipt: Receipt) {
  return locked(receipt, async current => {
    const { id, retry } = readOrder(current);
    return { retry, ...(id && { resume: true as const }) };
  });
}

export function submitOnce(receipt: Receipt, review: { confirmedRetry?: string; resume?: true },
  beforeDispatch: () => Promise<void>, submit: () => Promise<unknown>, beforeResume?: () => Promise<void>) {
  // Lock each caller separately so authorization, cancellation and stale reviews
  // cannot be inherited from the first caller.
  return locked(receipt, async (current, save, assertLocked) => {
    const prior = readOrder(current);
    if (prior.id && !review.confirmedRetry) {
      await beforeResume?.();
      return prior.id;
    }
    if (prior.retry !== review.confirmedRetry || Boolean(prior.id) !== Boolean(review.resume)) throw new Error(unknownOrder);
    await save('?' + randomUUID());
    try {
      await beforeDispatch();
      assertLocked();
    } catch (error) {
      await save(current ?? released);
      throw error;
    }
    let id;
    try {
      id = await submit();
    } catch (error) {
      if (error instanceof RejectedSubmission) await save(prior.id ? '!' + randomUUID() + ':' + prior.id : released);
      throw error;
    }
    if (typeof id !== 'string' || !validId(id)) throw new Error(unknownOrder);
    await save(id);
    return id;
  });
}

export function updateRunwayTask(receipt: Receipt, id: string, state: 'failed' | 'replaceable' | 'running') {
  return locked(receipt, async (current, save) => {
    const prior = readOrder(current);
    if (prior.id !== id) return;
    if (state === 'failed') await save(released);
    else if (state === 'running') {
      if (prior.retry) await save(id);
    } else if (!prior.retry) await save('!' + randomUUID() + ':' + id);
  });
}
