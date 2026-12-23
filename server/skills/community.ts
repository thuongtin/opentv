import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { BUNDLED_ONLY_SKILLS, validateSkillCatalogManifest, type SkillCatalogEntry } from '../../shared/skill-catalog.ts';

export function communityEntries(skills: SkillCatalogEntry[]) {
  return skills.filter(s => s.author?.official === false && s.author.name?.trim() && !BUNDLED_ONLY_SKILLS.includes(s.id));
}

export async function communityData(dir: string) {
  try {
    return await readCommunityData(dir);
  } catch {
    console.warn('[skills] Community previews unavailable. Continuing with official skills.');
    return { skills: [], objects: undefined };
  }
}

async function readCommunityData(dir: string) {
  const packed = path.join(dir, '..', 'community-skills.json');
  const archive = await readFile(packed, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  const source = archive ?? await readFile(path.join(dir, 'catalog.json'), 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!source) return { skills: [] };
  const raw = JSON.parse(source);
  const result = validateSkillCatalogManifest(raw);
  if (!result.ok || (archive && !raw.objects)) throw new Error('Invalid community archive');
  return {
    skills: communityEntries(result.manifest.skills),
    objects: archive ? raw.objects as Record<string, string> : undefined,
  };
}
