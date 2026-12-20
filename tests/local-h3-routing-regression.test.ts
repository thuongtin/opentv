import assert from 'node:assert/strict';
import { test } from 'node:test';
import { routedH3Model } from '../server/providers/local-video-models.ts';
import type { ProviderConfig } from '../shared/types.ts';

const local = { id: 'local-minimax-h3', name: 'Local H3', kind: 'local-video', enabled: true } as ProviderConfig;

test('local H3 aliases route without providerId when compatible text providers are enabled', () => {
  const providers: ProviderConfig[] = [local, { id: 'openai', name: 'OpenAI', kind: 'openai-compatible', enabled: true, baseUrl: 'https://api.example.test/v1' } as ProviderConfig];
  for (const [alias, expected] of [['local-h3', 'local/minimax-h3-fl2va'], ['local-h3-ref', 'local/minimax-h3-ref2va'], ['minimax-h3-local', 'local/minimax-h3-fl2va']] as const) {
    const routed = routedH3Model(providers, alias);
    assert.ok(routed);
    assert.equal(routed.id, expected);
    assert.equal(routed.ownerId, undefined);
  }
});

test('media-capable compatible aliases remain ambiguous without an explicit route', () => {
  const providers: ProviderConfig[] = [local, {
    id: 'ark', name: 'Ark', kind: 'openai-compatible', enabled: true,
    customModels: [{ id: 'local-h3', modality: 'video' }],
  } as ProviderConfig];
  assert.throws(() => routedH3Model(providers, 'local-h3'), /Ambiguous local alias/);
});

test('local-h3-image stays ambiguous with a configured compatible base URL', () => {
  const providers: ProviderConfig[] = [local, { id: 'openai', name: 'OpenAI', kind: 'openai-compatible', enabled: true, baseUrl: 'https://api.example.test/v1' } as ProviderConfig];
  assert.throws(() => routedH3Model(providers, 'local-h3-image'), /Ambiguous local alias/);
});

test('text modality keeps short aliases ambiguous with compatible endpoints', () => {
  const providers = [local, { id: 'openai', name: 'OpenAI', kind: 'openai-compatible', enabled: true, baseUrl: 'https://api.example.test/v1' } as ProviderConfig];
  assert.throws(() => routedH3Model(providers, 'local-h3', undefined, 'text'), /Ambiguous local alias/);
});

test('local custom alias and case variant remain ambiguous', () => {
  const provider = { ...local, customModels: [{ id: 'LOCAL-H3', aliases: ['other'] }] } as ProviderConfig;
  assert.throws(() => routedH3Model([provider], 'local-h3'), /Ambiguous local alias/);
});
