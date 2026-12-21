import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { ProviderService } from '../../server/providers/store.ts';

test('a pinned Agnes route keeps its model and credentials on the selected channel', async t => {
  const root = await mkdtemp(join(tmpdir(), 'agnes-route-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(join(root, 'config.json'));
  const cn = 'https://api.agnes-ai.cn/v1';
  const model = 'agnes-video-2.5-flash';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(url);
    assert.equal(new Headers(init.headers).get('authorization'), 'Bearer cn-fixture');
    return Response.json({ data: [{ id: model }, { id: 'agnes-3.0-flash' }] });
  });
  const provider = { id: 'studio-cn', kind: 'openai-compatible' as const, baseUrl: cn };
  await service.upsertProvider({ ...provider, id: 'studio-global', baseUrl: 'https://apihub.agnes-ai.com/v1', apiKey: 'global-fixture' });
  await service.upsertProvider(provider);
  const locked = (id: string) => service.resolveModel(id, 'video', provider.id, undefined, { requireProvider: true });
  await assert.rejects(locked(model), /credentials|key/i);
  assert.deepEqual(calls, []);
  await service.upsertProvider({ ...provider, apiKey: 'cn-fixture' });
  const selected = await locked(model);
  assert.equal(selected.provider.id, provider.id);
  assert.equal(selected.model.modality, 'video');
  assert.equal(selected.model.id, model);
  await assert.rejects(locked('agnes-3.0-flash'), /does not support video/);
  assert.deepEqual([...new Set(calls)], [cn + '/models']);
});
