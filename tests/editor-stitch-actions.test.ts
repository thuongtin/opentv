import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test, { type TestContext } from 'node:test';
import type { CanvasNode } from '../shared/types.ts';
import { VALID_MP4_BUFFER } from './fixtures/media.ts';
import { createServer } from './fixtures/server.ts';
import { launchBrowser, resolveChromeBinary } from './helpers/browser.ts';

const chrome = resolveChromeBinary();
const options = { skip: chrome ? false : 'Requires Chrome' };

async function projectFixture(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'opentv-editor-actions-'));
  const server = await createServer({
    projectsDir: path.join(root, 'projects'), configPath: path.join(root, 'config.json'),
    templatesPath: path.join(root, 'templates.json'), enableWatcher: false, webDistDir: path.resolve('web/dist'),
  });
  t.after(async () => { await server.close(); await rm(root, { recursive: true, force: true }); });
  const { project, canvas } = await server.store.createProject({ name: 'Stitch', aspectRatio: '9:16' });
  const movie = await server.store.saveAssetBuffer(project.id, {
    filename: 'wide.mp4', buffer: VALID_MP4_BUFFER, kind: 'video', category: 'video',
  });
  const editor: CanvasNode = { id: 'edit', type: 'editor', position: { x: 520, y: 120 },
    data: { nodeType: 'editor', status: 'idle', label: 'Cut' } };
  const wide: CanvasNode = { id: 'wide', type: 'video', position: { x: 0, y: 400 },
    data: { nodeType: 'video', status: 'completed', label: 'Wide', outputAssets: [{ ...movie, width: 1280, height: 720 }] } };
  const missing: CanvasNode = { id: 'empty', type: 'video', position: { x: 0, y: 0 },
    data: { nodeType: 'video', status: 'idle', label: 'Opening' } };
  const base = `/api/projects/${project.id}/canvases/${canvas.id}`;
  async function setup(nodes: CanvasNode[], connected: string[]) {
    await server.store.updateCanvas(project.id, canvas.id, {
      nodes: [...nodes, editor], edges: connected.map(source => ({ id: source, source, target: editor.id })),
    });
  }
  const submit = (wait = false) => server.app.request(base + (wait ? '/stitch?wait=1' : '/stitch'), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nodeId: editor.id }),
  });
  return { server, project, canvas, setup, submit, base, editor, movie, wide, missing };
}

async function fixture(t: TestContext) {
  assert.ok(chrome);
  const data = await projectFixture(t);
  const { server, project, canvas } = data;
  const { url } = await server.listen(0, '127.0.0.1');
  const browser = await launchBrowser(t, { executablePath: chrome, args: ['--no-sandbox'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  const open = () => page.goto(`${url}/projects/${project.id}/canvas/${canvas.id}?lang=en`);
  const click = (id: string) => page.locator(`[data-testid="${id}"]`).click();
  // Inspect the submitted settings without starting a renderer during teardown.
  const posts: string[] = [];
  const languages: string[] = [];
  await page.setRequestInterception(true);
  page.on('request', async req => {
    if (req.url().endsWith('/stitch') && req.method() === 'POST') {
      posts.push(req.postData()!);
      languages.push(req.headers()['accept-language']);
      await req.respond({ status: 400, contentType: 'application/json', body: '{}' });
    } else {
      await req.continue({}, 0);
    }
  });
  async function submitted() {
    await t.waitFor(() => assert.equal(posts.length, 1));
    assert.deepEqual(languages, ['en-US']);
    return JSON.parse(posts[0]);
  }
  return { ...data, page, click, open, submitted, posts };
}

test('dock quick stitch forwards the compacted timeline subtitle and rendering settings', options, async t => {
  const { editor, movie, setup, open, click, page, submitted } = await fixture(t);
  editor.data.editorTimeline = {
    aspectRatio: '16:9', resolution: '720p', fps: 25, keepClipAudio: false,
    clips: [{ id: 'clip', kind: 'video', track: 'video', assetPath: movie.relativePath,
      label: 'Wide', startSec: 0, durationSec: 1 }],
    subtitles: [{ id: 'line', style: 'vivid', startSec: 0, endSec: 1, text: 'Sunset' }],
  };
  await setup([], []);
  await open();
  await page.locator('.otv-editor-empty').click();
  await click('dock-run-btn');
  const body = await submitted();
  assert.equal(body.timeline.burnSubtitles, true);
  assert.equal(body.timeline.subtitles[0].style, 'vivid');
  for (const field of ['burnSubtitles', 'aspectRatio', 'resolution', 'fps', 'keepClipAudio']) {
    assert.equal(body[field], body.timeline[field], field);
  }
});

async function retryAfterEdit(t: TestContext, saveFails: boolean) {
  const { server, page, setup, open, submit, base, editor, movie, missing, submitted, posts } = await fixture(t);
  editor.data.inputAssets = [movie];
  await setup([missing], [missing.id]);
  const { jobId } = await (await submit()).json() as { jobId: string };
  await t.waitFor(() => assert.equal(server.executor.getJob(jobId)?.status, 'error'));
  await open();
  await page.waitForSelector('.otv-edge-delete-btn');
  const release = Promise.withResolvers<void>();
  let saving = false;
  let saved = false;
  const reads: boolean[] = [];
  page.on('request', async req => {
    if (req.url().endsWith(base) && req.method() === 'PUT') {
      saving = true;
      await release.promise;
      if (saveFails) await req.respond({ status: 500, contentType: 'application/json', body: '{}' }, 1);
    }
    if (req.url().endsWith(base) && req.method() === 'GET') reads.push(saved);
  });
  page.on('response', res => {
    if (res.url().endsWith(base) && res.request().method() === 'PUT' && res.ok()) saved = true;
  });
  try {
    await page.$eval('.otv-edge-delete-btn', el => (el as HTMLButtonElement).click());
    await t.waitFor(() => assert.ok(saving));
    await page.locator('.otv-subbar-jobs-pill').click();
    await page.locator(`[data-testid="export-job-action-${jobId}"]:enabled`).click();
  } finally {
    release.resolve();
  }
  if (saveFails) {
    await t.waitFor(async () => assert.ok(reads.length || await page.evaluate(() => document.body.innerText.includes('Save failed'))));
    assert.deepEqual(reads, []);
    assert.deepEqual(posts, []);
    return;
  }
  await t.waitFor(() => assert.ok(reads.length));
  assert.deepEqual(reads, [true]);
  assert.equal((await submitted()).nodeId, editor.id);
}

test('queue retry waits for the corrected canvas to be saved before reading its inputs', options,
  t => retryAfterEdit(t, false));

test('queue retry stops before rereading the old canvas if saving fails', options,
  t => retryAfterEdit(t, true));

test('editor destination derives framing and resolution from its own video', options, async t => {
  const { page, click, setup, open, submitted, wide, movie, server, project } = await fixture(t);
  const portrait = await server.store.saveAssetBuffer(project.id, {
    filename: 'tall.mp4', buffer: VALID_MP4_BUFFER, kind: 'video', category: 'video',
  });
  await setup([{ ...wide, id: 'portrait', position: { x: 0, y: 0 },
    data: { ...wide.data, outputAssets: [{ ...portrait, width: 720, height: 1280 }] } }, wide], [wide.id]);
  await open();
  await click('export-settings-btn');
  await page.waitForSelector('[data-testid="export-resolution"]');
  const ratio = () => page.$eval('[data-testid="export-resolution"]', el => el.textContent ?? '');
  assert.match(await ratio(), /9:16/);
  await click('export-destination');
  await click('export-destination-option-edit');
  assert.match(await ratio(), /16:9/);
  await click('export-confirm');
  const body = await submitted();
  assert.deepEqual(body.clipPaths, [movie.relativePath]);
  assert.equal(body.aspectRatio, '16:9');
  assert.equal(body.resolution, '720p');
});

test('an empty upstream image calls for usable media without suggesting disconnection', options, async t => {
  const { page, setup, open, click, missing } = await fixture(t);
  await setup([{ ...missing, type: 'image', data: { ...missing.data, nodeType: 'image' } }], [missing.id]);
  await open();
  await click('export-settings-btn');
  await click('export-destination');
  await click('export-destination-option-edit');
  const message = await page.$eval('.otv-export-no-media', el => el.textContent ?? '');
  assert.doesNotMatch(message, /disconnect/i);
  assert.match(message, /video or image/i);
});

test('local export explains which incomplete nodes will be skipped', options, async t => {
  const { page, setup, open, click, missing, wide } = await fixture(t);
  await setup([missing, wide], []);
  await open();
  await click('export-settings-btn');
  await page.waitForSelector('[data-testid="export-confirm"]:enabled');
  assert.match(await page.$eval('.otv-export', el => el.textContent ?? ''), /skip.*Opening/i);
});

test('validation for an empty upstream image identifies the node and suggests usable media', async t => {
  const { submit, setup, missing } = await projectFixture(t);
  await setup([{ ...missing, type: 'image', data: { ...missing.data, nodeType: 'image' } }], [missing.id]);
  const response = await submit(true);
  assert.equal(response.status, 400);
  const { error } = await response.json() as { error: string };
  assert.match(error, /Opening/);
  assert.doesNotMatch(error, /断开/);
  assert.match(error, /视频或图片/);
});

test('opening a template before the shot is ready leaves no empty saved timeline', options, async t => {
  const { server, project, canvas, setup, missing, editor, open, page, click } = await fixture(t);
  await setup([missing], [missing.id]);
  await open();
  await page.locator('.otv-editor-tpl-pill:nth-child(2)').click();
  await page.waitForSelector('.otv-ve-clip-subtitle');
  await click('close-video-editor-btn');
  await page.waitForSelector('[data-testid="video-editor-workbench"]', { hidden: true });
  const saved = await server.store.getCanvas(project.id, canvas.id);
  assert.equal(saved.nodes.find(node => node.id === editor.id)?.data.editorTimeline, undefined);
});

test('zero-visual validation localizes the node list and preserves the HTTP error contract', async t => {
  const { server, base, setup, editor, missing } = await projectFixture(t);
  const other: CanvasNode = { ...missing, id: 'last', position: { x: 0, y: 400 },
    data: { ...missing.data, label: 'Ending' } };
  await setup([missing, other], [missing.id, other.id]);
  for (const [language, message] of [
    ['zh-CN', '请先完成上游节点（Opening、Ending），或连接可用的视频或图片后再合成。'],
    ['en-US', 'Finish the upstream nodes (Opening, Ending) or connect a usable video or image before stitching.'],
  ]) {
    const response = await server.app.request(base + '/stitch?wait=1', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept-Language': language },
      body: JSON.stringify({ nodeId: editor.id }),
    });
    assert.equal(response.status, 400);
    const body = await response.json() as { code: string; reason: string; error: string };
    assert.equal(body.code, 'node_validation_error');
    assert.equal(body.reason, 'editor_missing_media');
    assert.equal(body.error, message);
  }
});
