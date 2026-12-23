import assert from 'node:assert/strict';
import { json } from 'node:stream/consumers';
import { BUNDLED_ONLY_SKILLS, type SkillCatalogManifest } from '../shared/skill-catalog.ts';
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { realpathSync } from 'node:fs';
import { communityEntries } from '../server/skills/community.ts';
import { listBundledSkills } from '../server/mcp/hosts.ts';
import { collectSkillFiles, DEFAULT_SKILLS_DIR, distributionManifest, validateRepositorySkillCatalog } from './skills-catalog.ts';

const repo = path.dirname(DEFAULT_SKILLS_DIR);
const pluginFile = (host: string) => path.join(repo, '.' + host + '-plugin', 'plugin.json');

export async function syncPluginSkills() {
  const skills = (await listBundledSkills(repo)).map(id => './skills/' + id);
  for (const host of ['codex', 'cursor']) {
    const file = pluginFile(host);
    const plugin = JSON.parse(await readFile(file, 'utf8'));
    await writeFile(file, JSON.stringify({ ...plugin, skills }, null, 2) + '\n');
  }
}

export function checkAutomaticSkills(catalog: SkillCatalogManifest, actual: string[]) {
  const official = catalog.skills.filter(skill => skill.author?.official === true).map(skill => skill.id);
  const expected = [...official, ...BUNDLED_ONLY_SKILLS].sort();
  assert.deepEqual(actual, expected, 'Unexpected automatic skill installation list');
}

async function bundledOnlyEntries(dir: string) {
  return Promise.all(BUNDLED_ONLY_SKILLS.map(async id => ({ id, files: await collectSkillFiles(path.join(dir, id)) })));
}

async function distributionPlan() {
  const result = await validateRepositorySkillCatalog();
  if (!result.ok) throw new Error(result.errors.join('\n'));
  const manifest = distributionManifest(result.manifest);
  const extra = await bundledOnlyEntries(DEFAULT_SKILLS_DIR);
  const entries = [...manifest.skills, ...extra];
  const ids = entries.map(skill => skill.id).sort();
  checkAutomaticSkills(result.manifest, await listBundledSkills(repo));
  checkAutomaticSkills(result.manifest, ids);
  const paths = ids.map(id => './skills/' + id);
  for (const host of ['codex', 'cursor', 'claude']) {
    const { skills } = JSON.parse(await readFile(pluginFile(host), 'utf8'));
    assert.ok(Array.isArray(skills) && skills.every(file => paths.includes(file)), 'Unexpected skill in ' + host + ' plugin');
    if (host !== 'claude') assert.deepEqual(skills, paths, 'Run npm run skills:sync to update plugin skills');
  }
  const skills = communityEntries(result.manifest.skills);
  const objects: Record<string, string> = {};
  for (const skill of skills) {
    for (const file of skill.files) {
      objects[file.sha256] = await readFile(path.join(DEFAULT_SKILLS_DIR, skill.id, file.path), 'base64');
    }
  }
  const community = JSON.stringify({ ...result.manifest, skills, objects });
  return { manifest, entries, ids, extra, community };
}

export async function checkSkillBundle(root: string) {
  const { manifest, ids, extra, community } = await distributionPlan();
  const dir = path.join(root, 'skills');
  assert.deepEqual((await readdir(dir)).sort(), [...ids, 'catalog.json'].sort());
  assert.deepEqual(await listBundledSkills(root), ids);
  const packed = await validateRepositorySkillCatalog(dir);
  if (!packed.ok) throw new Error(packed.errors.join('\n'));
  assert.deepEqual(packed.manifest, manifest);
  assert.deepEqual(await bundledOnlyEntries(dir), extra);
  assert.equal(await readFile(path.join(root, 'community-skills.json'), 'utf8'), community);
}

export async function stageSkills(root: string) {
  const { manifest, entries, community } = await distributionPlan();
  const dir = path.join(root, 'skills');
  assert.notEqual(path.resolve(dir), DEFAULT_SKILLS_DIR);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  for (const skill of entries) {
    for (const file of skill.files) {
      const target = path.join(dir, skill.id, file.path);
      await mkdir(path.dirname(target), { recursive: true });
      await copyFile(path.join(DEFAULT_SKILLS_DIR, skill.id, file.path), target);
    }
  }
  await writeFile(path.join(dir, 'catalog.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(path.join(root, 'community-skills.json'), community);
  await checkSkillBundle(root);
  return manifest;
}

export async function checkNpmSkills(files: string[]) {
  const { entries } = await distributionPlan();
  const expected = ['dist/community-skills.json', 'dist/skills/catalog.json', ...entries.flatMap(skill =>
    skill.files.map(file => 'dist/skills/' + skill.id + '/' + file.path))];
  const actual = files.filter(file => file.endsWith('community-skills.json') || /^(dist\/)?skills\/|\/SKILL\.md$|\/skills\/catalog\.json$/.test(file));
  assert.deepEqual(actual.sort(), expected.sort(), 'Unexpected skills in npm package');
}

if (process.argv[1] && import.meta.filename === realpathSync(process.argv[1])) {
  if (process.argv[2] === '--check-npm') {
    const [{ files }] = await json(process.stdin) as Array<{ files: Array<{ path: string }> }>;
    await checkNpmSkills(files.map(file => file.path));
  } else {
    await stageSkills(path.join(repo, 'dist'));
  }
}
