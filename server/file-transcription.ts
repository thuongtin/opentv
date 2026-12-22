import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { maxTranscriptionBytes } from '../shared/file-transcription.ts';
import type { ProviderService } from './providers/store.ts';

export function fileTranscriptionRoutes(providers: ProviderService) {
  const routes = new Hono();
  routes.get('/models', async c => {
    const { transcriptionTarget } = await import('./providers/file-transcription.ts');
    try {
      const target = await transcriptionTarget(providers, c.req.query('providerId') ?? '', c.req.raw.signal);
      return c.json(target, 200, { 'Cache-Control': 'no-store' });
    } catch {
      return c.json({ error: 'transcription_models_unavailable' }, 400);
    }
  });
  routes.post('/', bodyLimit({ maxSize: maxTranscriptionBytes + 8192 }), async c => {
    const { transcribeFile } = await import('./providers/file-transcription.ts');
    let dispatched = false;
    try {
      const form = await c.req.formData();
      const file = form.get('file');
      const confirmation = form.get('confirmation');
      if (!(file instanceof File) || typeof confirmation !== 'string' || [...form.keys()].length !== 2) {
        return c.json({ error: 'invalid_transcription_form' }, 400);
      }
      const text = await transcribeFile(providers, file, JSON.parse(confirmation), c.req.raw.signal, async () => {
        dispatched = true;
      });
      return c.json({ text }, 200, { 'Cache-Control': 'no-store' });
    } catch {
      return dispatched ? c.json({ error: 'transcription_failed' }, 502)
        : c.json({ error: 'transcription_not_sent' }, 400);
    }
  });
  return routes;
}
