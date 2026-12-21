import assert from 'node:assert/strict';
import { test, type TestContext } from 'node:test';
import { generateCompatibleImage } from '../server/providers/compatible.ts';
import { compatibleImageSpec } from '../shared/ark-image.ts';
import { compatibleCatalog, readCompatibleCatalog } from '../shared/compatible-capabilities.ts';
import { getMediaNodeDimensions } from '../shared/media-node-layout.ts';
import { getAllowedAspectRatios, getAllowedResolutions, reconcileNodeParamsForModel } from '../shared/model-capabilities.ts';
import { supportsModelTransparentBackground } from '../shared/model-presentation.ts';
import type { CanvasNode } from '../shared/types.ts';
import { dockSpecChoices, reconcileDockSelection } from '../web/src/components/canvas/dockSpecChoices.ts';
import { makeValidPng } from './fixtures/media.ts';

const relay = { providerId: 'relay', baseUrl: 'https://relay.invalid/v1' };
const ark = { providerId: 'volcengine-ark', baseUrl: 'https://ark.invalid/v3' };
const model = 'gpt-image-2';
const request = { ...relay, model, prompt: 'light' };
const ratios = ['1:1', '16:9', '9:16', '3:4', '4:3', '3:2', '2:3', '5:4', '4:5', '2:1', '1:2', '21:9', '9:21'] as const;
const png = makeValidPng();

function mockImages(t: TestContext) {
  const calls: Request[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls.push(new Request(url, init));
    return Response.json({ data: [{ b64_json: png.toString('base64') }] });
  });
  return calls;
}

test('fixed GPT sizes follow the exact canvas ratio, alignment, area and edge limits on both routes', () => {
  const ids = [model, 'gpt-image-2.5', 'gpt-image-2.6', 'gpt-image-2.5-flare', 'gpt-image-2.6-sunburst'];
  for (const entry of compatibleCatalog(relay, readCompatibleCatalog(ids.map(id => ({ id }))))) {
    for (const mode of ['text-to-image', 'image-to-image']) {
      assert.deepEqual(new Set(getAllowedAspectRatios('image', entry, mode)), new Set(['auto', ...ratios]));
      for (const aspectRatio of ratios) {
        assert.equal(getMediaNodeDimensions(aspectRatio).cssAspect, aspectRatio.replace(':', ' / '));
        const resolutions = getAllowedResolutions('image', entry, aspectRatio, mode);
        assert.deepEqual(resolutions, ['1K', '2K', '4K']);
        for (const resolution of resolutions) {
          const spec = compatibleImageSpec(relay.providerId, relay.baseUrl, entry,
            { mode, aspectRatio, resolution }, mode === 'image-to-image' ? 1 : 0);
          assert.ok(spec.size, spec.error);
          const [w, h] = spec.size.split('x').map(Number);
          const [x, y] = aspectRatio.split(':').map(Number);
          assert.equal(w * y, h * x);
          assert.ok(w % 16 === 0 && h % 16 === 0 && Math.max(w, h) <= 3840);
          assert.ok(w * h >= 655_360 && w * h <= 8_294_400);
        }
      }
    }
  }
});

test('generations and multipart edits send the selected size and transparent PNG, auto omits size', async t => {
  const calls = mockImages(t);
  await generateCompatibleImage({ ...request, aspectRatio: '9:16', resolution: '1k', background: 'transparent' });
  assert.deepEqual(await calls[0].json(), { model, prompt: 'light', size: '720x1280', background: 'transparent', output_format: 'png' });
  await generateCompatibleImage({ ...request, model: 'gpt-image-2.6', aspectRatio: '16:9', resolution: '4K',
    background: 'transparent', referenceImages: [png] });
  assert.equal(calls[1].url, relay.baseUrl + '/images/edits');
  const form = await calls[1].formData();
  assert.equal(form.get('size'), '3840x2160');
  assert.equal(form.get('background'), 'transparent');
  assert.equal(form.get('output_format'), 'png');
  assert.equal(form.has('outscale'), false);
  await generateCompatibleImage({ ...request, aspectRatio: 'adaptive', background: 'opaque' });
  assert.deepEqual(await calls[2].json(), { model, prompt: 'light', background: 'opaque' });
  await generateCompatibleImage({ ...request, referenceImages: [png], aspectRatio: 'auto', background: 'auto' });
  assert.deepEqual([...(await calls[3].formData()).keys()], ['model', 'prompt', 'image']);
  assert.equal(calls.length, 4);
});

test('catalog profiles narrow generation and JSON edits separately, including implicit edits', async t => {
  const calls = mockImages(t);
  const id = 'gpt-image-2.5-sunburst';
  const profiles = {
    generations: { profiles: [{ aspect_ratio: '1:1', resolution: '1K' }] },
    edits: { profiles: [{ aspect_ratio: '16:9', resolution: '2k' }, { aspect_ratio: '4:5', resolution: '8K' }] },
  };
  const [descriptor] = compatibleCatalog(relay, readCompatibleCatalog([{ id, capabilities: { protocol: 'openai-images-edit-json', profiles } }]));
  assert.deepEqual(getAllowedAspectRatios('image', descriptor), ['auto', '1:1']);
  assert.deepEqual(getAllowedAspectRatios('image', descriptor, 'edit'), ['auto', '16:9']);
  assert.deepEqual(getAllowedResolutions('image', descriptor, '16:9', 'edit'), ['2K']);
  const base = { ...request, descriptor, model: id };
  const referenceImages = ['https://assets.invalid/ref.png'];
  await generateCompatibleImage({ ...base, aspectRatio: '16:9', referenceImages, background: 'transparent' });
  assert.deepEqual(await calls[0].json(), { model: id, prompt: 'light', size: '2816x1584', background: 'transparent',
    output_format: 'png', images: [{ image_url: referenceImages[0] }] });
  await assert.rejects(generateCompatibleImage({ ...base, aspectRatio: '1:1', referenceImages }), /edits/);
  await assert.rejects(generateCompatibleImage({ ...base, aspectRatio: '16:9' }), /generation/);
  await assert.rejects(generateCompatibleImage({ ...base, aspectRatio: '16:9', resolution: '4K', referenceImages }), /edits/);
  assert.equal(calls.length, 1);
});

test('unknown aliases and legacy models never inherit custom sizes from display names', async t => {
  const calls = mockImages(t);
  for (const id of ['gpt-image-1', 'my-gpt-image-2', 'gpt-image-2.6-preview']) {
    const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id }]));
    assert.equal(supportsModelTransparentBackground({ ...entry, displayName: model }), id === 'gpt-image-1');
    assert.deepEqual(getAllowedAspectRatios('image', entry), ['auto', '9:16', '16:9', '1:1']);
    await generateCompatibleImage({ ...request, model: id, aspectRatio: '9:16', resolution: '1K' });
    assert.deepEqual(await calls.at(-1)!.json(), { model: id, prompt: 'light' });
  }
});

test('every Ark Seedream fixed size is aligned to eight pixels at the exact requested ratio', () => {
  const versions = ['5-5', '5-0-pro', '5-0-flash', '5-0-lite', '4-5', '4-0', '3-0-t2i'];
  const rows = versions.map(version => ({ id: 'doubao-seedream-' + version }));
  for (const entry of compatibleCatalog(ark, readCompatibleCatalog(rows))) {
    const fixed = getAllowedAspectRatios('image', entry).filter(ratio => ratio !== 'auto');
    assert.equal(fixed.length, entry.id.endsWith('3-0-t2i') ? 5 : ratios.length);
    for (const aspectRatio of fixed) {
      const [x, y] = aspectRatio.split(':').map(Number);
      for (const resolution of getAllowedResolutions('image', entry, aspectRatio)) {
        const { size, error } = compatibleImageSpec(ark.providerId, ark.baseUrl, entry, { aspectRatio, resolution }, 0);
        assert.ok(size, error);
        const [w, h] = size.split('x').map(Number);
        const context = `${entry.id} ${resolution} ${aspectRatio} → ${size}`;
        assert.ok(w > 0 && h > 0 && w % 8 === 0 && h % 8 === 0, context);
        assert.equal(w * y, h * x, context);
      }
    }
  }
});

test('Seedream extended ratios retain version limits and reject fixed scale before dispatch', async t => {
  const calls = mockImages(t);
  const seedream = { ...request, ...ark, model: 'doubao-seedream-5-0-flash-260915', aspectRatio: '9:21', resolution: '2K' };
  await generateCompatibleImage(seedream);
  assert.equal((await calls[0].json()).size, '1320x3080');
  let dispatches = 0;
  const beforeDispatch = async () => { dispatches++; };
  for (const invalid of [
    { ...request, aspectRatio: '0:0' }, { ...request, aspectRatio: '1:1', resolution: '3K' },
    { ...request, mode: 'upscale', referenceImages: [png] }, { ...request, outscale: 2 },
    { ...seedream, model: 'doubao-seedream-3-0-t2i-250415', resolution: '1K' },
    { ...seedream, mode: 'upscale', referenceImages: [png], outscale: 4 },
  ]) await assert.rejects(generateCompatibleImage({ ...invalid, beforeDispatch }), /does not support/);
  assert.equal(dispatches, 0);
  assert.equal(calls.length, 1);
});

test('dock follows attached sources, preserves stale choices and hides unsent auto resolution', () => {
  const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model, capabilities: { profiles: {
    generations: { profiles: [{ aspect_ratio: '9:16', resolution: '1K' }] },
    edits: { profiles: [{ aspect_ratio: '9:16', resolution: '2K' }] },
  } } }]));
  const node: CanvasNode = {
    id: 'node', type: 'image', position: { x: 0, y: 0 },
    data: { nodeType: 'image', status: 'idle', label: 'image', mode: 'text-to-image', aspectRatio: '9:16', resolution: '1K' },
  };
  assert.deepEqual(dockSpecChoices(node, entry).allowedResolutions, ['1K']);
  node.data.inputAssets = [{ id: 'image', kind: 'image', relativePath: 'a.png', name: 'a.png', createdAt: '' }];
  const choices = dockSpecChoices(node, entry);
  assert.equal(choices.specMode, 'image-to-image');
  assert.deepEqual(choices.allowedResolutions, ['2K']);
  assert.deepEqual(reconcileNodeParamsForModel('image', { ...node.data, mode: choices.specMode }, entry), {});
  assert.match(compatibleImageSpec(relay.providerId, relay.baseUrl, entry, node.data, 1).error!, /1K/);
  node.data.aspectRatio = 'auto';
  assert.deepEqual(dockSpecChoices(node, entry).allowedResolutions, []);
  assert.deepEqual(compatibleImageSpec(relay.providerId, relay.baseUrl, entry, node.data, 1), { edit: 'multipart' });
});

test('catalog or manual scope can narrow editing but cannot enable arbitrary profiles', () => {
  const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model }]));
  const customModels = [{ ...entry, compatible: undefined, capabilities: { imageEditProfiles: [{ aspectRatio: '9:16', resolution: '2K' }] } }];
  for (const capabilities of [
    { profiles: { edits: { profiles: [{ aspect_ratio: '9:16', resolution: '4K' }] } } },
    { profiles: { edits: { profiles: [] } } }, { image_edits: false }, { max_input_images: 0 },
  ]) {
    const [restricted] = compatibleCatalog({ ...relay, customModels }, readCompatibleCatalog([{ id: model, capabilities }]));
    assert.deepEqual(restricted.supportedModes, ['text-to-image']);
    assert.ok(compatibleImageSpec(relay.providerId, relay.baseUrl, restricted, {}, 1).error);
  }
});

test('null or absent profile lists keep standard image routes while empty arrays disable just that route', () => {
  function catalog(generations: unknown, edits: unknown) {
    return compatibleCatalog(relay, readCompatibleCatalog([{ id: model, capabilities: { profiles: { generations, edits } } }]))[0];
  }
  for (const missing of [null, undefined, {}, { profiles: null }]) {
    const entry = catalog(missing, missing);
    assert.notEqual(entry.available, false);
    assert.deepEqual(entry.supportedModes, ['text-to-image', 'image-to-image']);
    assert.equal(compatibleImageSpec(relay.providerId, relay.baseUrl, entry, {}, 1).edit, 'multipart');
    assert.deepEqual(catalog(missing, { profiles: [] }).supportedModes, ['text-to-image']);
    assert.deepEqual(catalog({ profiles: [] }, missing).supportedModes, ['image-to-image']);
  }
  assert.equal(catalog({ profiles: [] }, { profiles: [] }).available, false);
});

test('switching models selects the target edit tier immediately when references imply an edit', () => {
  const [previous, target] = compatibleCatalog(relay, readCompatibleCatalog([
    { id: 'other-image' },
    { id: model, capabilities: { profiles: {
      generations: { profiles: [{ aspect_ratio: '16:9', resolution: '1K' }] },
      edits: { profiles: [{ aspect_ratio: '16:9', resolution: '2K' }] },
    } } },
  ]));
  const node: CanvasNode = {
    id: 'shot', type: 'image', position: { x: 0, y: 0 },
    data: { nodeType: 'image', status: 'idle', label: 'shot', mode: 'text-to-image', aspectRatio: '16:9',
      model: target.id, providerId: target.providerId },
  };
  assert.equal(reconcileDockSelection(node, target, previous).resolution, '1K');
  node.data.resolution = '1K';
  assert.deepEqual(reconcileDockSelection(node, target, previous), {});
  node.data.inputAssets = [{ id: 'ref', kind: 'image', relativePath: 'a.png', name: 'a.png', createdAt: '' }];
  assert.deepEqual(reconcileDockSelection(node, target, target), {});
  assert.equal(reconcileDockSelection(node, target, { ...target, providerId: 'other' }).resolution, '2K');
  assert.equal(reconcileDockSelection(node, target, previous, { ...node.data, resolution: undefined }).resolution, '2K');
  const patch = reconcileDockSelection(node, target, previous);
  assert.deepEqual(patch, { resolution: '2K' });
  assert.deepEqual(compatibleImageSpec(relay.providerId, relay.baseUrl, target, { ...node.data, ...patch }, 1),
    { edit: 'multipart', size: '2816x1584' });
});

test('changing a fixed or auto ratio replaces only an incompatible tier on the same model', () => {
  const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model, capabilities: { profiles: {
    generations: { profiles: [
      { aspect_ratio: '1:1', resolution: '1K' }, { aspect_ratio: '16:9', resolution: '2K' },
      { aspect_ratio: '9:16', resolution: '1K' }, { aspect_ratio: '9:16', resolution: '2K' },
    ] },
    edits: { profiles: [{ aspect_ratio: '16:9', resolution: '4K' }] },
  } } }]));
  const node: CanvasNode = {
    id: 'shot', type: 'image', position: { x: 0, y: 0 },
    data: { nodeType: 'image', status: 'idle', label: 'shot', mode: 'text-to-image',
      model: entry.id, providerId: entry.providerId, aspectRatio: '1:1', resolution: '1K' },
  };
  const select = (aspectRatio: CanvasNode['data']['aspectRatio']) =>
    reconcileDockSelection(node, entry, entry, { ...node.data, aspectRatio });
  assert.deepEqual(select('16:9'), { resolution: '2K' });
  node.data.aspectRatio = 'auto';
  assert.deepEqual(select('16:9'), { resolution: '2K' });
  node.data.resolution = '2K';
  assert.deepEqual(select('9:16'), {});
  node.data.inputAssets = [{ id: 'ref', kind: 'image', relativePath: 'a.png', name: 'a.png', createdAt: '' }];
  assert.deepEqual(select('16:9'), { resolution: '4K' });
  node.data.aspectRatio = '16:9';
  assert.deepEqual(select('16:9'), {});
});

test('GPT defaults are normalized and stale tiers fall back only when no resolution was requested', () => {
  const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model, capabilities: { profiles: {
    generations: { profiles: [{ aspect_ratio: '16:9', resolution: '1K' }, { aspect_ratio: '16:9', resolution: '2K' }] },
    edits: { profiles: [{ aspect_ratio: '16:9', resolution: '2K' }] },
  } } }]));
  const aspectRatio = '16:9';
  entry.capabilities!.defaultImageProfile = { aspectRatio, resolution: ' 2k ' };
  entry.capabilities!.defaultImageEditProfile = { aspectRatio, resolution: '4K' };
  const spec = (count: number, resolution?: string) =>
    compatibleImageSpec(relay.providerId, relay.baseUrl, entry, { aspectRatio, resolution }, count);
  assert.equal(spec(0).size, '2816x1584');
  assert.equal(spec(1).size, '2816x1584');
  entry.capabilities!.defaultImageProfile.resolution = '8K';
  assert.equal(spec(0).size, '1280x720');
  assert.match(spec(1, '4K').error!, /4K/);
});

test('an unconnected edit still reports invalid edit framing, tier and background before missing input', () => {
  const [entry] = compatibleCatalog(relay, readCompatibleCatalog([{ id: model, capabilities: { profiles: {
    generations: { profiles: [{ aspect_ratio: '1:1', resolution: '1K' }] },
    edits: { profiles: [{ aspect_ratio: '16:9', resolution: '2K' }] },
  } } }]));
  const check = (aspectRatio: string, resolution: string, background?: string) =>
    compatibleImageSpec(relay.providerId, relay.baseUrl, entry, { mode: 'image-to-image', aspectRatio, resolution, background }, 0);
  assert.match(check('1:1', '1K').error ?? '', /1:1 1K for edits/);
  assert.match(check('16:9', '1K').error ?? '', /16:9 1K for edits/);
  assert.match(check('16:9', '2K', 'invalid').error ?? '', /Invalid image background/);
  assert.deepEqual(check('16:9', '2K'), { inputError: 'Image editing requires a source image.' });
});

test('Ark rejects invalid request and saved backgrounds before dispatch', async t => {
  const calls = mockImages(t);
  const id = 'doubao-seedream-5-0-pro';
  const invalid = { imageBackground: 'invalid' };
  assert.match(compatibleImageSpec(ark.providerId, ark.baseUrl, id, { background: 'invalid' }, 0).error ?? '',
    /Invalid image background/);
  let dispatched = false;
  await assert.rejects(generateCompatibleImage({
    ...request, ...ark, model: id, ...invalid, beforeDispatch: async () => { dispatched = true; },
  }), /Invalid image background/);
  assert.equal(dispatched, false);
  assert.equal(calls.length, 0);
});
