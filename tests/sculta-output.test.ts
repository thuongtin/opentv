import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import type { ChildProcess } from 'node:child_process';
import { ChildProcessRegistry } from '../server/child-processes.ts';
import { buildScultaAsset, renderScultaGlbView } from '../server/media/sculta.ts';
import { ProjectStore } from '../server/projects/store.ts';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

async function fixture(t: TestContext) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sculta-output-'));
  // Node runs the synthetic "render" or "eval" script in the project's cwd.
  const env = { SCULTA_BIN: process.execPath };
  t.after(async () => {
    await rm(dir, { recursive: true, force: true });
  });
  const store = new ProjectStore(dir);
  const { project } = await store.createProject({ name: 'fixture', kind: 'short-drama', aspectRatio: '16:9' });
  const glbRelativePath = 'assets/3d/input.glb';
  const input = path.join(project.rootDir, glbRelativePath);
  await mkdir(path.dirname(input), { recursive: true });
  await writeFile(input, 'original');
  const cli = (name: string, body: string) => writeFile(path.join(project.rootDir, name), `
    const write = (flag, bytes) => require('node:fs').writeFileSync(process.argv[process.argv.indexOf(flag)+1], bytes);
    ${body}
  `);
  let persisted = 0;
  const onPersist = () => persisted++;
  const render = (signal?: AbortSignal) => renderScultaGlbView(store, project.id, { glbRelativePath, signal, onPersist }, env);
  const build = (drawBlueprint = false) => buildScultaAsset(store, project.id, { code: 'box()', drawBlueprint, onPersist }, env);
  const images = () => store.listProjectAssets(project.id, { kind: 'image' });
  const intact = async () => {
    assert.equal(persisted, 0);
    assert.deepEqual((await readdir(project.rootDir)).filter(name => name.startsWith('.sculta-')), []);
    assert.deepEqual(await images(), []);
    assert.deepEqual((await store.listProjectAssets(project.id, { kind: 'model3d' })).map(a => a.relativePath), [glbRelativePath]);
    assert.equal(await readFile(input, 'utf8'), 'original');
  };
  return { cli, render, build, intact, images, root: project.rootDir, count: () => persisted };
}

test('Sculta rejects empty render and build previews before persisting, then recovers', async t => {
  const f = await fixture(t);
  await f.cli('render', 'process.stdin.resume();');
  await assert.rejects(f.render(), { code: 'LOCAL_OUTPUT_INVALID', message: /without producing PNG/ });
  await f.cli('render', "process.stdin.resume(); write('--out', '');");
  await assert.rejects(f.render(), { code: 'LOCAL_OUTPUT_INVALID', message: /empty PNG/ });
  await f.cli('eval', "write('--out', 'glTF'); write('--render', '');");
  await assert.rejects(f.build(), { code: 'LOCAL_OUTPUT_INVALID', message: /empty PNG/ });
  await f.cli('eval', "write('--out', '');");
  await assert.rejects(f.build(), { code: 'LOCAL_OUTPUT_INVALID', message: /empty GLB/ });
  await f.intact();
  await f.cli('eval', "if (process.argv.includes('--critique')) { console.error('unknown flag'); process.exit(2); } write('--out', 'glTF');");
  assert.equal((await f.build()).previewAsset, undefined);
  await f.cli('render', `process.stdin.resume(); write('--out', Buffer.from('${png}', 'base64'));`);
  const [{ previewAsset }, second] = await Promise.all([f.render(), f.render()]);
  assert.notEqual(previewAsset.relativePath, second.previewAsset.relativePath);
  assert.deepEqual(await readFile(path.join(f.root, previewAsset.relativePath)), Buffer.from(png, 'base64'));
  assert.equal(f.count(), 3);
  assert.equal((await f.images()).length, 2);
});

test('Sculta survives early exit with stdin pending and concurrent cancellation', async t => {
  const f = await fixture(t);
  await f.cli('render', 'process.exit(1)');
  const registry = new ChildProcessRegistry();
  const track = registry.track.bind(registry);
  const controller = new AbortController();
  const closed: Promise<unknown>[] = [];
  const children: ChildProcess[] = [];
  registry.track = child => {
    track(child);
    children.push(child);
    closed.push(once(child, 'close'));
    // Fill the pipe before the short load script so early exit reliably breaks a pending write.
    child.stdin!.write(Buffer.alloc(4 * 1024 * 1024));
    if (closed.length === 2) child.once('spawn', () => controller.abort());
  };
  await registry.run(async () => {
    await assert.rejects(f.render(), { code: 'process', message: /stdin/ });
    await f.cli('render', 'process.on("SIGTERM", () => setTimeout(() => process.exit(0), 100)); setInterval(() => {}, 1000)');
    await assert.rejects(f.render(controller.signal), /cancelled/);
    assert.ok(children[1].exitCode !== null || children[1].signalCode !== null);
  });
  await Promise.all(closed);
  assert.equal(closed.length, 2);
  await f.intact();
});

test('Sculta rejects mismatched formats before publishing any assets', async t => {
  const f = await fixture(t);
  const video = new URL('../web/public/campaigns/yearend-hero-6s.mp4', import.meta.url);
  await f.cli('render', `process.stdin.resume(); require('node:fs').copyFileSync(new URL('${video}'), process.argv[process.argv.indexOf('--out') + 1]);`);
  await assert.rejects(f.render(), { code: 'LOCAL_OUTPUT_INVALID', message: /invalid PNG/ });
  await f.cli('eval', `write('--out', 'glTF'); require('node:fs').copyFileSync(new URL('${video}'), process.argv[process.argv.indexOf('--render') + 1]);`);
  await assert.rejects(f.build(), { code: 'LOCAL_OUTPUT_INVALID', message: /invalid PNG/ });
  await f.cli('eval', "write('--out', 'wrong');");
  await assert.rejects(f.build(), { code: 'LOCAL_OUTPUT_INVALID', message: /invalid GLB/ });
  await f.cli('eval', "write('--out', 'glTF'); write('--draw', '<html><svg/></html>');");
  await assert.rejects(f.build(true), { code: 'LOCAL_OUTPUT_INVALID', message: /invalid SVG/ });
  await f.intact();
  await f.cli('eval', `write('--out', 'glTF'); write('--draw', '<?xml version="1.0"?> <!-- drawing --> <svg/>');`);
  assert.ok((await f.build(true)).blueprintAsset);
});

test('Sculta paired renders do not require an unused stdin pipe', async t => {
  const f = await fixture(t);
  const registry = new ChildProcessRegistry();
  const track = registry.track.bind(registry);
  let stdinIgnored = false;
  registry.track = child => { track(child); stdinIgnored = child.stdin === null; };
  await mkdir(path.join(f.root, 'assets', 'scripts'), { recursive: true });
  await writeFile(path.join(f.root, 'assets', 'scripts', 'input.sculta'), 'box()');
  await f.cli('render', `write('--out', Buffer.from('${png}', 'base64')); process.exit(0);`);
  const result = await registry.run(() => f.render());
  assert.ok(result.previewAsset);
  assert.equal(stdinIgnored, true);
});

test('Sculta preserves stdout diagnostics when stdin closes after a failed process', async t => {
  const f = await fixture(t);
  const registry = new ChildProcessRegistry();
  const track = registry.track.bind(registry);
  registry.track = child => { track(child); child.stdin?.write(Buffer.alloc(4 * 1024 * 1024)); };
  await f.cli('render', "process.stdout.write('stdout diagnostic'); process.exit(1);");
  await assert.rejects(registry.run(() => f.render()), /stdout diagnostic/);
});
