import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('archive dependencies load on demand and initialization errors reach the caller', async t => {
  const uploadError = new Error('upload parser unavailable');
  const readerError = new Error('ZIP reader unavailable');
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === 'busboy') throw uploadError;
      if (specifier === 'yauzl') throw readerError;
      return next(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { createServer } = await import('./fixtures/server.ts');
  const home = await mkdtemp(join(tmpdir(), 'opentv-archive-'));
  t.after(() => rm(home, { recursive: true, force: true }));
  const server = await createServer({
    projectsDir: join(home, 'projects'), configPath: join(home, 'config.json'), enableWatcher: false,
  });
  t.after(() => server.close());

  let failure: Error | undefined;
  server.app.onError((error, c) => {
    failure = error;
    return c.text('unavailable', 500);
  });
  const response = await server.app.request('/api/projects/import', {
    method: 'POST', headers: { 'Content-Type': 'application/zip' }, body: new Uint8Array([1]),
  });
  assert.equal(response.status, 500);
  assert.equal(failure, uploadError);

  const { withArchive } = await import('../server/projects/archive-reader.ts');
  await assert.rejects(withArchive(Buffer.of(1), async () => {}), error => error === readerError);
});
