import type { NodeTake } from './types.ts';

export function isOpenDesignVideoTake(take?: NodeTake): boolean {
  // Older adaptation retakes saved the model but omitted the dispatch provider.
  if (take?.providerId !== undefined) return take.providerId === 'opendesign-account';
  return take?.modelId?.startsWith('opendesign:') === true;
}
