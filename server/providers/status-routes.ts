import type { Hono } from 'hono';
import type { MusePoolStatusSnapshot } from '../../shared/muse-pool.ts';
import { currentTextTarget } from '../agents/text-target.ts';
import { detectLocalVideoEngine } from './local-video.ts';
import { readMusePoolStatus } from './muse-pool.ts';
import type { ProviderService } from './store.ts';

/** Pool counts for the Muse Pool settings card; null when the provider is not a Muse Pool gateway. */
export async function musePoolStatusFor(providers: ProviderService, id: string): Promise<MusePoolStatusSnapshot | null> {
  const provider = (await providers.listProviders()).find((p) => p.id === id);
  if (!provider || provider.kind !== 'local-video' || detectLocalVideoEngine(provider) !== 'muse-pool') return null;
  // The saved key stays on the server; the client only receives counts.
  const apiKey = await providers.getAgentProviderApiKey(provider);
  return readMusePoolStatus({ ...provider, apiKey });
}

/** Read-only provider lookups used by Settings and the agent text picker. */
export function registerProviderStatusRoutes(api: Hono, providers: ProviderService) {
  api.get('/providers/:id/muse-pool/status', async (c) => {
    const status = await musePoolStatusFor(providers, c.req.param('id'));
    return c.json(status ?? { ok: false, error: 'not-found' }, status ? 200 : 404, { 'Cache-Control': 'no-store' });
  });

  api.get('/providers/:id/text-target', async (c) => {
    // fail-open: an unresolved target renders as "no text target" in the picker
    const target = await currentTextTarget(providers, c.req.param('id')).catch(() => null);
    return c.json({ target }, 200, { 'Cache-Control': 'no-store' });
  });
}
