export { isSyncHost } from '../../shared/sync-lipsync.ts';
import { syncEndpoint } from '../../shared/sync-lipsync.ts';
import type { compatibleFetch } from './compatible.ts';

export async function syncModels(opts: { baseUrl: string; apiKey?: string }, signal: AbortSignal, request: typeof compatibleFetch) {
  const base = syncEndpoint(opts.baseUrl);
  if (!base || !opts.apiKey?.trim()) throw new Error('Check your Sync endpoint and dedicated API key.');
  return request(base + '/models', { signal, redirect: 'error', headers: { 'x-api-key': opts.apiKey.trim() } });
}

export function syncModelRows(rows: Array<{ name?: string; deprecatedAt?: string; modality?: string }>) {
  return rows.filter(row => typeof row?.name === 'string' && !row.deprecatedAt)
    .map(row => ({ ...row, id: row.name, modality: row.modality ?? 'video' }));
}
