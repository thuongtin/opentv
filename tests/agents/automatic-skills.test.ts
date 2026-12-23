import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import fs, { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { bootstrapDetectedMcpHosts, inspectMcpHostStatuses, syncInstalledMcpHosts, uninstallMcpHost } from '../../server/mcp/hosts.ts';

async function fixture(t: TestContext) {
  const root = await mkdtemp(path.join(os.tmpdir(), '技能 auto '));
  t.after(() => rm(root, { recursive: true, force: true }));
  const home = path.join(root, '.opentv');
  const env = { HOME: root, USERPROFILE: root, PATH: '', OPENTV_HOME: home, OPENTV_DESKTOP_APP: '1' };
  const repoRoot = path.join(root, 'app');
  const agents = path.join(root, '.agents', 'skills');
  const claude = path.join(root, '.claude', 'skills');
  const config = path.join(root, '.codex', 'config.toml');
  await mkdir(path.dirname(config), { recursive: true });
  await writeFile(config, '# keep\n');
  await mkdir(agents, { recursive: true });
  const skillsToInstall = ['opentv-director', 'another'];
  for (const name of skillsToInstall) {
    const dir = path.join(repoRoot, 'skills', name);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'SKILL.md'), 'bundled');
  }
  await writeFile(path.join(repoRoot, 'skills', 'catalog.json'), JSON.stringify({
    skills: skillsToInstall.map(id => ({ id, author: { official: true } })),
  }));
  const options = { home, env, repoRoot, applicationsDirs: [], isExecutable: () => false, appVersion: '0.1.2' };
  const other = path.join(agents, 'another', 'SKILL.md');
  const addAlias = async () => {
    await mkdir(path.dirname(claude), { recursive: true });
    await symlink(agents, claude, process.platform === 'win32' ? 'junction' : 'dir');
    await writeFile(path.join(root, '.claude.json'), '{}');
  };
  return { root, options, config, agents, claude, other, addAlias };
}

for (const kind of ['symlink', 'file', 'directory', 'empty', 'dangling']) {
  test(`desktop auto-connect skips an unmanaged skill entry (${kind}) and continues across shared hosts`, {
    skip: process.platform === 'win32' && kind === 'dangling',
  }, async t => {
    const { root, options, config, agents, other, addAlias } = await fixture(t);
    await addAlias();
    const target = path.join(agents, 'opentv-director');
    const user = path.join(root, 'personal');
    const link = kind === 'symlink' || kind === 'dangling';
    if (link) {
      await mkdir(user);
      await writeFile(path.join(user, 'SKILL.md'), 'mine');
      await symlink(user, target, process.platform === 'win32' ? 'junction' : 'dir');
      if (kind === 'dangling') await rm(user, { recursive: true });
    } else if (kind === 'file') await writeFile(target, 'mine');
    else {
      await mkdir(target);
      if (kind === 'directory') await writeFile(path.join(target, 'SKILL.md'), 'mine');
    }
    const log = t.mock.method(console, 'warn', () => {});
    const boot = await bootstrapDetectedMcpHosts(options);
    assert.deepEqual(boot.connectedHosts, ['codex', 'claude']);
    assert.deepEqual(boot.skippedSkills, ['opentv-director']);
    assert.deepEqual(boot.updatedSkills, ['another']);
    const { hosts } = await inspectMcpHostStatuses(options);
    assert.equal(hosts.codex.status, 'connected');
    assert.equal(hosts.claude.status, 'connected');
    assert.equal(hosts.codex.installedSkills.includes('opentv-director'), kind === 'symlink' || kind === 'directory');
    assert.match(await readFile(config, 'utf8'), /mcp_servers.opentv/);
    assert.equal(await readFile(other, 'utf8'), 'bundled');
    assert.ok(log.mock.calls.some(call => call.arguments.join(' ').includes('opentv-director')));
    assert.ok(log.mock.calls.every(call => !call.arguments.join(' ').includes(root)));
    assert.deepEqual((await bootstrapDetectedMcpHosts(options)).alreadyConnectedHosts, ['codex', 'claude']);
    const upgraded = await syncInstalledMcpHosts({ ...options, appVersion: '0.1.4' });
    assert.deepEqual(upgraded.skippedSkills, ['opentv-director']);
    assert.deepEqual(upgraded.updatedSkills, ['another']);
    await uninstallMcpHost({ ...options, host: 'codex' });
    await uninstallMcpHost({ ...options, host: 'claude' });
    assert.ok(!existsSync(other));
    if (link) assert.ok((await lstat(target)).isSymbolicLink());
    if (kind === 'empty') assert.deepEqual(await readdir(target), []);
    else if (kind === 'dangling') assert.ok(!existsSync(user));
    else assert.equal(await readFile(kind === 'file' ? target : path.join(target, 'SKILL.md'), 'utf8'), 'mine');
  });
}

test('aliased skill roots keep a single installer marker and both host records until the last disconnect', async t => {
  const { options, agents, claude, other, addAlias } = await fixture(t);
  await addAlias();
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).connectedHosts, ['codex', 'claude']);
  const state = JSON.parse(await readFile(path.join(options.home, 'install-state.json'), 'utf8'));
  assert.equal(state.hosts.codex.skillsDirectory, agents);
  assert.equal(state.hosts.claude.skillsDirectory, claude);
  const marker = path.join(agents, 'another', 'opentv-install.json');
  assert.equal(JSON.parse(await readFile(marker, 'utf8')).host, 'codex');
  assert.equal((await uninstallMcpHost({ ...options, host: 'codex' })).keptSharedSkills, true);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  await uninstallMcpHost({ ...options, host: 'claude' });
  assert.ok(!existsSync(other));
});

test('normal first launch installs immediately and upgrades existing managed skills in place', async t => {
  const { options, other } = await fixture(t);
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).updatedSkills, ['another', 'opentv-director']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  for (const appVersion of ['0.1.3', '0.1.4']) {
    await writeFile(path.join(options.repoRoot, 'skills', 'another', 'SKILL.md'), appVersion);
    assert.deepEqual((await bootstrapDetectedMcpHosts({ ...options, appVersion })).connectedHosts, []);
    assert.deepEqual((await syncInstalledMcpHosts({ ...options, appVersion })).updatedSkills, ['another', 'opentv-director']);
    assert.equal(await readFile(other, 'utf8'), appVersion);
    assert.deepEqual((await syncInstalledMcpHosts({ ...options, appVersion })).updatedSkills, []);
  }
});

test('a newly detected host reuses an earlier host’s actual skills directory without rewriting its marker', async t => {
  const { options, agents, addAlias } = await fixture(t);
  await bootstrapDetectedMcpHosts(options);
  const marker = path.join(agents, 'another', 'opentv-install.json');
  const original = await readFile(marker);
  await addAlias();
  const next = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(next.connectedHosts, ['claude']);
  assert.deepEqual(next.updatedSkills, []);
  assert.deepEqual(await readFile(marker), original);
});

test('a failed automatic install can retry without claiming an existing empty skill directory', async t => {
  const { options, agents, other } = await fixture(t);
  const empty = path.join(agents, 'opentv-director');
  await mkdir(empty);
  const nested = path.join(options.repoRoot, 'skills', 'another', 'docs');
  await mkdir(nested);
  await writeFile(path.join(nested, 'guide.md'), 'guide');
  const rename = fs.rename;
  const mock = t.mock.method(fs, 'rename', async (from: string, to: string) => {
    if (to === path.join(options.home, 'install-state.json')) throw new Error('Injected late failure');
    await rename(from, to);
  });
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).failedHosts, ['codex']);
  mock.mock.restore();
  assert.ok(!existsSync(other));
  const retry = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(retry.connectedHosts, ['codex']);
  assert.deepEqual(retry.updatedSkills, ['another']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  assert.deepEqual(await readdir(empty), []);
});

test('a non-object installation marker cannot turn user files into an install destination', async t => {
  const { options, agents } = await fixture(t);
  const dir = path.join(agents, 'opentv-director');
  await mkdir(dir);
  await writeFile(path.join(dir, 'SKILL.md'), 'mine');
  await writeFile(path.join(dir, 'opentv-install.json'), '"missing"');
  const result = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(result.skippedSkills, ['opentv-director']);
  assert.equal(await readFile(path.join(dir, 'SKILL.md'), 'utf8'), 'mine');
});

test('startup recovers a pending first install without excluding the newly created skill forever', async t => {
  const { options, agents, other } = await fixture(t);
  const { InstallTransaction } = await import('../../server/mcp/install-transaction.ts');
  const empty = path.join(agents, 'opentv-director');
  await mkdir(empty);
  const rename = fs.rename;
  const fail = t.mock.method(fs, 'rename', async (from: string, to: string) => {
    if (to === path.join(options.home, 'install-state.json')) throw new Error('Interrupted before saving the final state');
    await rename(from, to);
  });
  const interrupt = t.mock.method(InstallTransaction.prototype, 'rollback', async () => {
    throw new Error('Process stopped before rollback');
  });
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).failedHosts, ['codex']);
  fail.mock.restore();
  interrupt.mock.restore();
  assert.ok(existsSync(other));
  const restarted = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(restarted.connectedHosts, ['codex']);
  assert.deepEqual(restarted.updatedSkills, ['another']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  assert.deepEqual(await readdir(empty), []);
});

test('an inaccessible skill root is reported instead of claiming a successful sync', async t => {
  const { options, agents } = await fixture(t);
  await bootstrapDetectedMcpHosts(options);
  await rm(agents, { recursive: true });
  await writeFile(agents, 'user file');
  const { hosts } = await inspectMcpHostStatuses(options);
  assert.equal(hosts.codex.status, 'outdated');
  assert.equal(hosts.codex.skillsUpToDate, false);
  assert.equal(await readFile(agents, 'utf8'), 'user file');
});

test('a failed first file rename leaves no empty destination blocking the next startup', async t => {
  const { options, other } = await fixture(t);
  const rename = fs.rename;
  const mock = t.mock.method(fs, 'rename', async (from: string, to: string) => {
    if (to === other) throw new Error('Injected first file failure');
    await rename(from, to);
  });
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).failedHosts, ['codex']);
  mock.mock.restore();
  assert.ok(!existsSync(other));
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).updatedSkills, ['another', 'opentv-director']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
});

test('recovery retries a staged skill and preserves a user directory created after interruption', async t => {
  const { options, agents, other } = await fixture(t);
  const { InstallTransaction } = await import('../../server/mcp/install-transaction.ts');
  const rename = fs.rename;
  let staged = '';
  const fail = t.mock.method(fs, 'rename', async (from: string, to: string) => {
    if (to !== other) return rename(from, to);
    staged = from;
    throw new Error('Interrupted before first rename');
  });
  const interrupt = t.mock.method(InstallTransaction.prototype, 'rollback', async () => {
    throw new Error('Stopped before rollback');
  });
  assert.deepEqual((await bootstrapDetectedMcpHosts(options)).failedHosts, ['codex']);
  fail.mock.restore();
  interrupt.mock.restore();
  // Reproduce an abrupt exit, which cannot run atomicWrite's finally block.
  assert.ok(staged.startsWith(other + '.tmp-'));
  await mkdir(path.dirname(other), { recursive: true });
  await writeFile(staged, 'bundled');
  const unstarted = path.join(agents, 'opentv-director');
  await mkdir(unstarted);
  const retry = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(retry.updatedSkills, ['another']);
  assert.deepEqual(retry.skippedSkills, ['opentv-director']);
  assert.deepEqual(await readdir(unstarted), []);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  assert.ok(!existsSync(staged));
});

test('a later shared host restores missing skills without rewriting its healthy siblings', async t => {
  const { options, agents, other, addAlias } = await fixture(t);
  await bootstrapDetectedMcpHosts(options);
  const marker = path.join(agents, 'opentv-director', 'opentv-install.json');
  const original = await readFile(marker);
  await rm(path.dirname(other), { recursive: true });
  await addAlias();
  const next = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(next.connectedHosts, ['claude']);
  assert.deepEqual(next.updatedSkills, ['another']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  assert.deepEqual(await readFile(marker), original);
});

test('a malformed marker field cannot abort setup or authorize overwriting an existing skill', async t => {
  const { options, agents, other } = await fixture(t);
  const dir = path.join(agents, 'opentv-director');
  await mkdir(dir);
  await writeFile(path.join(dir, 'SKILL.md'), 'mine');
  await writeFile(path.join(dir, 'opentv-install.json'), JSON.stringify({
    managedBy: '@opentv/installer', installHome: options.home, repoRoot: { path: options.repoRoot },
  }));
  const result = await bootstrapDetectedMcpHosts(options);
  assert.deepEqual(result.connectedHosts, ['codex']);
  assert.deepEqual(result.skippedSkills, ['opentv-director']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
  assert.equal((await inspectMcpHostStatuses(options)).hosts.codex.status, 'connected');
  await syncInstalledMcpHosts({ ...options, appVersion: '0.1.4' });
  await uninstallMcpHost({ ...options, host: 'codex' });
  assert.equal(await readFile(path.join(dir, 'SKILL.md'), 'utf8'), 'mine');
});

for (const scenario of ['edited', 'renamed', 'missing', 'linked']) {
  test(`upgrade handles a managed skill with a ${scenario} file and keeps the host current`, async t => {
    const { options, other, root } = await fixture(t);
    const src = path.join(options.repoRoot, 'skills', 'another');
    const dir = path.dirname(other);
    await writeFile(path.join(src, 'old.md'), 'original');
    await bootstrapDetectedMcpHosts(options);
    await writeFile(path.join(src, 'SKILL.md'), 'updated');
    if (scenario === 'edited') await writeFile(other, 'personal');
    if (scenario === 'renamed') await fs.rename(path.join(src, 'old.md'), path.join(src, 'new.md'));
    if (scenario === 'missing') await rm(other);
    if (scenario === 'linked') await symlink(root, path.join(dir, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
    const next = { ...options, appVersion: '0.1.4' };
    const result = await syncInstalledMcpHosts(next);
    const preserved = scenario === 'edited' || scenario === 'linked';
    assert.equal(result.skippedSkills.includes('another'), preserved);
    assert.ok(result.updatedSkills.includes('opentv-director'));
    assert.equal(await readFile(other, 'utf8'), scenario === 'edited' ? 'personal' : preserved ? 'bundled' : 'updated');
    assert.equal((await inspectMcpHostStatuses(next)).hosts.codex.status, 'connected');
    assert.deepEqual((await syncInstalledMcpHosts(next)).updatedSkills, []);
    if (scenario === 'renamed') {
      assert.ok(!existsSync(path.join(dir, 'old.md')));
      assert.equal(await readFile(path.join(dir, 'new.md'), 'utf8'), 'original');
      assert.ok((await syncInstalledMcpHosts({ ...next, appVersion: '0.1.5' })).updatedSkills.includes('another'));
    }
  });
}

test('a matching early MCP installation without digests migrates on upgrade', async t => {
  const { options, agents, other } = await fixture(t);
  await bootstrapDetectedMcpHosts(options);
  const marker = path.join(agents, 'another', 'opentv-install.json');
  await writeFile(marker, JSON.stringify({
    managedBy: '@opentv/installer', installHome: options.home, repoRoot: options.repoRoot,
    host: 'codex', appVersion: '0.1.2', updatedAt: '2026-11-10T00:00:00.000Z',
  }));
  const result = await syncInstalledMcpHosts({ ...options, appVersion: '0.1.3' });
  assert.ok(result.updatedSkills.includes('another'));
  assert.ok(JSON.parse(await readFile(marker, 'utf8')).files['SKILL.md']);
  assert.equal(await readFile(other, 'utf8'), 'bundled');
});

test('marker paths use both separators and never schedule removals outside the skill', async t => {
  const { stageSkill } = await import('../../server/mcp/install-transaction.ts');
  const { readSkillMarker, markerFileName } = await import('../../server/mcp/skill-target.ts');
  const { hash } = await import('../../server/agent-models/engine/io.ts');
  const root = await mkdtemp(path.join(os.tmpdir(), 'marker-paths-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const target = path.join(root, 'skill');
  const src = path.join(root, 'src');
  await mkdir(src);
  await mkdir(path.join(target, 'refs'), { recursive: true });
  const outside = path.join(root, 'outside');
  await mkdir(outside);
  await writeFile(path.join(outside, 'victim.md'), 'keep');
  await symlink(outside, path.join(target, 'link'), process.platform === 'win32' ? 'junction' : 'dir');
  await writeFile(path.join(root, 'victim.md'), 'keep');
  const old = path.join(target, 'refs', 'old.md');
  await writeFile(old, 'keep');
  for (const sep of ['/', path.win32.sep]) {
    const names = ['../victim.md', 'link/victim.md', 'refs//old.md', 'refs/./old.md', '/victim.md',
      'C:/victim.md', 'C:victim.md', 'refs/../victim.md', 'refs/old.md'].map(name => name.replaceAll('/', sep));
    const files = Object.fromEntries(names.map(name => [name, hash('keep')]));
    await writeFile(path.join(target, 'opentv-install.json'), JSON.stringify({ files }));
    const changes = await stageSkill(src, target, {});
    assert.deepEqual(changes.filter(c => c.after === null).map(c => c.file), [old]);
    const marker = await readSkillMarker(target);
    assert.deepEqual(Object.keys(marker!.files!).map(name => path.win32.normalize(name)), [
      path.win32.join('link', 'victim.md'), path.win32.join('refs', 'old.md'),
    ]);
    assert.deepEqual(names.map(name => markerFileName(name, path.win32)), [
      null, path.win32.join('link', 'victim.md'), null, null, null, null, null, null, path.win32.join('refs', 'old.md'),
    ]);
  }
});
