import { installationState } from './installation.ts';
import { lstat } from 'node:fs/promises';
import { inspectSkillTarget } from '../mcp/skill-target.ts';
import { OPENTV_INSTALLER_OWNER } from '../mcp/hosts.ts';
import { standaloneApiPrefix } from '../../shared/api-prefix.ts';
import { existsSync } from 'node:fs';
import path from 'node:path';
import {
  buildSkillResourceUri, detectSkillCoverImage, isSafeSkillRelativePath, isSkillRasterImagePath,
  type SkillInstallTargetInfo, type SkillCatalogEntry, type SkillOrigin, type SkillRecord,
} from '../../shared/skill-catalog.ts';

export async function skillRecord(
  targets: SkillInstallTargetInfo[],
  entry: SkillCatalogEntry,
  origin: SkillOrigin,
  disabledIds: Set<string>, repo: string, cache: string,
): Promise<SkillRecord> {
  if (origin !== 'custom' && entry.author?.official === false) origin = 'community';
  const installedHosts = targets.filter(target =>
    existsSync(path.join(target.skillsDirectory, entry.id, 'SKILL.md'))).map(target => target.id);
  const coverPath =
    entry.coverImage &&
    isSafeSkillRelativePath(entry.coverImage) &&
    isSkillRasterImagePath(entry.coverImage) &&
    entry.files.some((f) => f.path === entry.coverImage)
      ? entry.coverImage
      : detectSkillCoverImage(entry.files);
  const coverFile = coverPath ? entry.files.find((f) => f.path === coverPath) : undefined;
  const coverUrl =
    coverPath && coverFile
      ? `${standaloneApiPrefix}/skills/${encodeURIComponent(entry.id)}/asset?path=${encodeURIComponent(coverPath)}&v=${coverFile.sha256.slice(0, 12)}`
      : undefined;

  const record: SkillRecord = {
    ...entry,
    ...(coverPath ? { coverImage: coverPath } : {}),
    origin,
    enabled: !disabledIds.has(entry.id),
    installedHosts,
    resourceUri: buildSkillResourceUri(entry.resourceSlug),
    ...(coverUrl ? { coverUrl } : {}),
  };
  if (origin === 'community') {
    await inspectInstalls(record, targets, repo, cache);
    record.enabled &&= record.installedHosts.length > 0;
  }
  return record;
}

export async function withUpdateState(skill: SkillRecord, targets: SkillInstallTargetInfo[], repo: string, cache: string) {
  if (skill.origin !== 'community') await inspectInstalls(skill, targets, repo, cache);
  return skill;
}

export async function installedGuide(dir: string) {
  const marker = await inspectSkillTarget(dir);
  if (!marker || typeof marker === 'string' || marker.managedBy !== OPENTV_INSTALLER_OWNER ||
      marker.origin !== 'community' || marker.skillId !== path.basename(dir)) return false;
  const file = await lstat(path.join(dir, 'SKILL.md')).catch(error => {
    if (error.code !== 'ENOENT') console.warn('[skills] Cannot inspect installed guide.');
    return null;
  });
  return file?.isFile() && file.size <= 512 * 1024 ? marker : false;
}

async function inspectInstalls(skill: SkillRecord, targets: SkillInstallTargetInfo[], repo: string, cache: string) {
  delete skill.overwriteHosts;
  delete skill.updateState;
  const community = skill.origin === 'community';
  if (community) skill.currentInstall = false;
  for (const target of targets) {
    if (!skill.installedHosts.includes(target.id)) continue;
    const dir = path.join(target.skillsDirectory, skill.id);
    const marker = community ? await installedGuide(dir) : await inspectSkillTarget(dir);
    if (!marker || typeof marker === 'string' || marker.managedBy !== OPENTV_INSTALLER_OWNER) {
      if (community) skill.installedHosts = skill.installedHosts.filter(id => id !== target.id);
      continue;
    }
    const { same, modified } = await installationState(dir, marker, skill, repo, cache);
    if (modified) (skill.overwriteHosts ??= []).push(target.id);
    if (community && same && !skill.currentInstall) {
      skill.currentInstall = true;
      skill.installedHosts = [target.id, ...skill.installedHosts.filter(id => id !== target.id)];
    }
    if (!same && skill.updateState !== 'preserved') skill.updateState = modified ? 'preserved' : 'available';
  }
}
