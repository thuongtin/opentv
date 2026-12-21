import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { canvasPortMode } from '../shared/canvas-ports.ts';
import { normalizeVideoMode } from '../shared/node-validation.ts';
import { findCuratedModel } from '../shared/model-presets.ts';
import type { AccountStatus, CanvasNode, ProviderConfig } from '../shared/types.ts';
import { resolveNodeModeSwitchPatch } from '../web/src/components/canvas/nodeModeSelection.ts';
import { needsProviderSetupForNode } from '../web/src/utils/providerReadiness.ts';
import { createTestViteModuleLoader } from './helpers/vite-loader.ts';

const atlas: ProviderConfig = { id: 'atlascloud', name: 'AtlasCloud', kind: 'atlascloud', enabled: true, hasApiKey: true };
const veed = findCuratedModel('veed/lipsync')!;
const account: AccountStatus = { signedIn: false, mode: 'byok', connectorInstalled: false, checkedAt: '' };
const provider = { id: 'studio', name: 'Studio', kind: 'openai-compatible', enabled: true,
  baseUrl: 'https://studio.invalid/v2', hasApiKey: true } as const;
const models = compatibleCatalog({ providerId: provider.id, baseUrl: provider.baseUrl },
  readCompatibleCatalog(['sync-3', 'studio-lipsync'].map(id => ({ id, modality: 'video', protocol: 'sync-lipsync' }))));

for (const providerId of ['opendesign-account', 'volcengine-ark', 'atlascloud']) {
  test('switching to lip-sync restores the Atlas fallback from ' + providerId, () => {
    const providers: ProviderConfig[] = [{ ...atlas, hasApiKey: providerId !== atlas.id },
      { id: 'opendesign-account', kind: 'opendesign-account', name: 'Account', enabled: true },
      { ...provider, id: 'volcengine-ark' }];
    const patch = resolveNodeModeSwitchPatch({
      nodeType: 'video', modeId: 'lipsync', models: [veed], providers, accountStatus: account,
      nodeData: { nodeType: 'video', status: 'idle', label: 'Test', mode: 'text-to-video', model: 'previous', providerId, batchCount: 3 },
    });
    assert.equal(patch.model, veed.id);
    assert.equal(patch.providerId, atlas.id);
    assert.notEqual(patch.batchCount, 1);
  });
}

test('only Sync forces a single video and turns off audio generation', () => {
  for (const channel of [atlas, provider]) {
    const patch = resolveNodeModeSwitchPatch({
      nodeType: 'video', modeId: 'lipsync', models: [veed, ...models], providers: [atlas, provider], accountStatus: account,
      nodeData: { nodeType: 'video', status: 'idle', label: 'Test', mode: 'text-to-video', providerId: channel.id, batchCount: 3, generateAudio: true },
    });
    assert.equal(patch.providerId, channel.id);
    if (channel.id === atlas.id) {
      assert.notEqual(patch.batchCount, 1);
      assert.notEqual(patch.generateAudio, false);
    } else {
      assert.equal(patch.batchCount, 1);
      assert.equal(patch.generateAudio, false);
    }
  }
});

const node = (mode?: string): CanvasNode => ({ id: 'clip', position: { x: 0, y: 0 }, type: 'video',
  data: { nodeType: 'video', status: 'idle', label: 'Test', mode, providerId: provider.id, model: mode ? 'sync-3' : 'studio-lipsync' } });

test('compatible readiness resolves lip-sync aliases and rejects generic video senders', () => {
  for (const mode of ['lip-sync', 'lip_sync', undefined]) {
    const target = node(mode);
    assert.equal(needsProviderSetupForNode(target, account, [provider], true, models), false);
    const generic = { ...models[0], id: target.data.model!, compatible: { ...models[0].compatible!,
      protocol: 'openai-videos' as const, declared: { protocol: 'openai-videos' as const } } };
    assert.equal(needsProviderSetupForNode(target, account, [provider], true, [generic]), true);
  }
});

test('preflight asks for every Sync alias, but skips Atlas providers by kind', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { confirmLipSync } = await vite.ssrLoadModule('/src/store/runPreflight.ts');
  const prompts: string[] = [];
  const state = { locale: 'en-US', models, providers: [provider, { ...atlas, id: 'legacy' }],
    requestConfirmation: (text: string) => { prompts.push(text); return false; },
    pushToast: () => assert.fail('Unexpected setup prompt') };
  for (const mode of ['lip-sync', 'lip_sync', undefined]) {
    const target = node(mode);
    const specs = { clip: { syncBinding: '' } };
    assert.equal(await confirmLipSync(state, [target], specs), false);
    assert.match(specs.clip.syncBinding, /studio.invalid/);
  }
  assert.equal(await confirmLipSync(state, [{ ...node(), data: { mode: 'lipsync', providerId: 'legacy', model: veed.id } }], {}), true);
  assert.equal(prompts.length, 3);
});

test('an unconfigured video cannot run on a Sync-only channel without lip-sync inputs', () => {
  const target = node();
  delete target.data.model;
  assert.equal(needsProviderSetupForNode(target, account, [provider], true, models), true);
  delete target.data.providerId;
  assert.equal(needsProviderSetupForNode(target, account, [provider], true, models), true);
  target.data.model = 'sync-3';
  assert.equal(needsProviderSetupForNode(target, account, [provider], true, models), false);
});

test('preflight uses the matched service without a saved provider and blocks unknown lip-sync models', async t => {
  const vite = await createTestViteModuleLoader(t);
  const { confirmLipSync } = await vite.ssrLoadModule('/src/store/runPreflight.ts');
  const prompts: string[] = [];
  const warnings: string[] = [];
  const state = { locale: 'en-US', models, providers: [provider],
    requestConfirmation: (text: string) => { prompts.push(text); return true; },
    pushToast: (text: string) => warnings.push(text) };
  const target = node('lipsync');
  delete target.data.providerId;
  const specs = { clip: { syncBinding: '' } };
  assert.equal(await confirmLipSync(state, [target], specs), true);
  assert.match(specs.clip.syncBinding, /studio.invalid/);
  assert.match(prompts[0], /Studio · studio.invalid · sync-3/);
  target.data.model = 'unknown-lipsync';
  assert.equal(await confirmLipSync(state, [target], { clip: {} }), false);
  assert.equal(prompts.length, 1);
  assert.equal(warnings.length, 1);
});

test('inferred Lip-Sync mode and canvas ports agree on dedicated video models', () => {
  const target = node();
  for (const model of ['studio-lipsync', 'lipsync-2', 'sync-3']) {
    target.data.model = model;
    assert.equal(normalizeVideoMode(undefined, model), 'lipsync');
    assert.equal(canvasPortMode(target), 'lipsync');
  }
  target.data.mode = 'text-to-video';
  assert.equal(canvasPortMode(target), 'text-to-video');
  assert.equal(needsProviderSetupForNode(target, account, [provider], true, models), true);
});
