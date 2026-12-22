import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { ProviderService } from '../../server/providers/store.ts';

test('a locked compatible route needs explicit video metadata or a manual video entry', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'opentv-compatible-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const service = new ProviderService(path.join(root, 'config.json'));
  const id = 'custom-video', baseUrl = 'https://catalog.example/v1';
  const calls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    calls.push(url);
    return Response.json({ data: [
      { id: 'video-chat' }, { id: 'clip', modality: 'video' }, { id: 'image-video', type: 'video' },
    ] });
  });
  await service.upsertProvider({ id, kind: 'openai-compatible', baseUrl, apiKey: 'mock-credential' });
  const locked = (model: string) => service.resolveModel(model, 'video', id, undefined, { requireProvider: true });
  await assert.rejects(locked('video-chat'), /does not support video/);
  const { model } = await locked('clip');
  assert.deepEqual(model.supportedModes, ['text-to-video']);
  assert.equal((await locked('image-video')).model.modality, 'video');
  await service.upsertProvider({ id, customModels: [{ ...model, compatible: undefined, id: 'manual', aliases: ['studio'] }] });
  assert.equal((await locked('studio')).model.id, 'manual');
  await service.upsertProvider({ id, customModels: [{ ...model, compatible: undefined, id: 'manual', modality: 'text' }] });
  await assert.rejects(locked('manual'), /does not support video/);
  assert.deepEqual([...new Set(calls)], [baseUrl + '/models']);
});
