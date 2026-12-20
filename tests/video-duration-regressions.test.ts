import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { manageOpenDesignFixture } from './opendesign-fixture.ts';
import { clearAtlasCloudCaches, generateAtlasVideo } from '../server/providers/atlascloud.ts';
import { atlasVideoTimeoutMs } from '../server/providers/atlascloud-durations.ts';
import { reviewRow } from '../shared/run-review.ts';
import { CURATED_MODELS } from '../shared/model-presets.ts';
import type { CanvasDocument, CanvasNode } from '../shared/types.ts';

test('OpenDesign fixture restores preserved environment variables last', async t => {
  const environment = Reflect.get(process, 'env') as NodeJS.ProcessEnv;
  const priorSystemRoot = environment.SystemRoot;
  const priorNodeTestContext = environment.NODE_TEST_CONTEXT;
  t.after(() => {
    if (priorSystemRoot === undefined) delete environment.SystemRoot;
    else environment.SystemRoot = priorSystemRoot;
    if (priorNodeTestContext === undefined) delete environment.NODE_TEST_CONTEXT;
    else environment.NODE_TEST_CONTEXT = priorNodeTestContext;
  });
  environment.SystemRoot = 'fixture-system-root';
  environment.NODE_TEST_CONTEXT = 'fixture-test-context';
  const home = await mkdtemp(path.join(os.tmpdir(), 'opentv-env-'));
  const runtime = manageOpenDesignFixture(t, home);
  runtime.setEnvironment({ HOME: home });
  assert.equal(environment.SystemRoot, 'fixture-system-root');
  assert.equal(environment.NODE_TEST_CONTEXT, 'fixture-test-context');
});

const STATIC_ATLAS_VIDEO_MODELS = [
  ['alibaba/happywan/image-to-video', 2, 45],
  ['alibaba/happywan/text-to-video', 2, 45],
  ['alibaba/happywan/reference-to-video', 2, 45],
  ['alibaba/happywan-prime/image-to-video', 2, 45],
  ['alibaba/happywan/video-extend', 2, 45],
  ['bytedance/seedance-2.0-mini/image-to-video', 4, 15],
  ['bytedance/seedance-2.5-flash/image-to-video', 4, 30],
  ['bytedance/seedance-2.5/image-to-video', 4, 30],
] as const;

test('curated AtlasCloud video presets expose their static duration ranges', () => {
  for (const [id, minimum, maximum] of STATIC_ATLAS_VIDEO_MODELS) {
    const model = CURATED_MODELS.find(candidate => candidate.id === id);
    assert.ok(model, `missing curated model ${id}`);
    assert.equal(model.providerId, 'atlascloud');
    assert.deepEqual(model.capabilities?.durations, Array.from({ length: maximum - minimum + 1 }, (_, index) => index + minimum));
    assert.equal(model.capabilities?.defaultDuration, 5);
  }
  assert.equal(CURATED_MODELS.find(m => m.id === 'opendesign:happywan'), undefined);
});

test('legacy AtlasCloud video durations pass preflight for every curated preset', () => {
  const canvas = {
    id: 'canvas', projectId: 'project', name: 'Canvas', nodes: [], edges: [], viewport: { x: 0, y: 0, zoom: 1 },
    createdAt: '', updatedAt: '',
  } as CanvasDocument;
  for (const [id] of STATIC_ATLAS_VIDEO_MODELS) {
    const model = CURATED_MODELS.find(candidate => candidate.id === id);
    assert.ok(model, `missing curated model ${id}`);
    for (const durationSec of [4, 5, 8, 10]) {
      const node = {
        id: `${id}-${durationSec}`,
        type: 'video',
        position: { x: 0, y: 0 },
        data: {
          label: id, nodeType: 'video', status: 'idle', model: id, providerId: 'atlascloud',
          mode: 'image-to-video', prompt: 'waves', durationSec,
        },
      } as CanvasNode;
      assert.equal(reviewRow(canvas, node, [model], new Set([node.id])).state, 'run', `${id} ${durationSec}s should pass preflight`);
    }
  }
});

test('AtlasCloud video timeout formula supports long static durations', () => {
  assert.equal(atlasVideoTimeoutMs(5), 300_000);
  assert.ok(atlasVideoTimeoutMs(45) > 300_000);
  assert.equal(atlasVideoTimeoutMs(200), 1_800_000);
});

test('AtlasCloud video polling timeout follows submitted payload duration', async t => {
  clearAtlasCloudCaches();
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearAtlasCloudCaches();
  });
  let submitted: Record<string, unknown> | undefined;
  let polling = false;
  const originalNow = Date.now;
  t.after(() => { Date.now = originalNow; });
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/api/v1/models')) {
      return Response.json({ data: [{ model: 'alibaba/happywan/image-to-video', type: 'video', schema: 'https://schemas.test/happywan' }] });
    }
    if (url === 'https://schemas.test/happywan') {
      return Response.json({ properties: { duration: { enum: [5, 30], default: 5 }, prompt: { type: 'string' } } });
    }
    if (url.endsWith('/api/v1/model/generateVideo')) {
      submitted = JSON.parse(String(init?.body)) as Record<string, unknown>;
      polling = true;
      return Response.json({ data: { id: 'prediction-1' } });
    }
    if (url.endsWith('/api/v1/model/prediction/prediction-1')) {
      return Response.json({ data: { status: 'processing' } });
    }
    throw new Error(`Unexpected mock URL ${url}`);
  };
  let pollingClockReads = 0;
  Date.now = () => polling ? (pollingClockReads++ === 0 ? 0 : 1_000_000) : originalNow();
  await assert.rejects(generateAtlasVideo({
    baseUrl: 'https://atlas.test', apiKey: 'test-key', model: 'alibaba/happywan/image-to-video', prompt: 'waves',
    extraParams: { duration: 30 }, pollIntervalMs: 1,
  }), /timed out after 570s/);
  assert.equal(submitted?.duration, 30);
});
