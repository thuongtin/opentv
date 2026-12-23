// Keep preview, migration, and installation checks off the desktop startup path.
export { communityData } from './community.ts';
export { installationState, previousCatalog } from './installation.ts';
export { installedGuide, skillRecord, withUpdateState } from './record.ts';

import type { SkillRecord, SkillCatalogManifest } from '../../shared/skill-catalog.ts';
import { OPENTV_INSTALLER_APP_VERSION, OPENTV_INSTALLER_OWNER } from '../mcp/hosts.ts';
import { REPO_ROOT, skillResourcesRoot } from '../paths.ts';
import { createHash, randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { lstat, mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';

export async function replaceSkillDirectory(
  targetDir: string, force: boolean, prepare: (stageDir: string) => Promise<void>,
) {
  const resolvedDest = path.dirname(targetDir);
  const id = path.basename(targetDir);
  const stageDir = path.join(resolvedDest, `.opentv-stage-${id}-${randomUUID().slice(0, 8)}`);
  const backupDir = path.join(resolvedDest, `.opentv-backup-${id}-${randomUUID().slice(0, 8)}`);
  let movedBackup = false;
  try {
    await mkdir(stageDir, { recursive: true });
    await prepare(stageDir);
    try {
      await lstat(targetDir);
      await rename(targetDir, backupDir);
      movedBackup = true;
    } catch (err) {
      if ((err as NodeJS.ErrnoException)?.code !== 'ENOENT') throw err;
    }

    await rename(stageDir, targetDir);
    if (movedBackup && force) return backupDir;
    if (movedBackup) {
      await rm(backupDir, { recursive: true, force: true }).catch(() => undefined);
    }
  } catch (err) {
    if (movedBackup && !existsSync(targetDir)) {
      await rename(backupDir, targetDir).catch(() => {
        console.warn('[skills] Could not restore the original skill. The backup directory was retained.');
      });
    }
    await rm(stageDir, { recursive: true, force: true }).catch(() => undefined);
    throw err;
  }
}

export function installationMarker(
  item: { skill: SkillRecord; files: Array<{ relPath: string; bytes: Buffer }> },
  hostId: string, repoSkillsDir: string, homeDir: string, appVersion: string | undefined, manifest: SkillCatalogManifest,
) {
  return JSON.stringify(
    {
      managedBy: OPENTV_INSTALLER_OWNER,
      skillId: item.skill.id,
      version: item.skill.version,
      host: hostId,
      origin: item.skill.origin,
      repoRoot: repoSkillsDir === path.join(skillResourcesRoot(), 'skills') ? REPO_ROOT : path.dirname(repoSkillsDir),
      ...(item.skill.origin === 'official' ? { installHome: homeDir } : {}),
      files: Object.fromEntries(item.files.map(f => [path.normalize(f.relPath), createHash('sha256').update(f.bytes).digest('hex')])),
      appVersion: appVersion?.trim() || OPENTV_INSTALLER_APP_VERSION,
      ...(item.skill.origin === 'custom' ? {} : {
        catalogVersion: manifest.catalogVersion,
        generatedAt: manifest.generatedAt,
      }),
      updatedAt: new Date().toISOString(),
    },
    null,
    2,
  ) + '\n';
}
