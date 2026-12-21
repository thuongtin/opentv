import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

// A Sentry DSN embeds a public key before the host: https://<hex key>@host/id.
const DSN = /https?:\/\/[0-9a-f]{16,}@[a-z0-9.-]+(?::\d+)?\/\d+/i;

export function telemetryBuildOptions(env, channel) {
  // Self-built packages never report upstream, whatever the shell exports.
  if (channel === 'none') return { dsn: '', nativeReports: false };
  return { dsn: env.OPENTV_SENTRY_DSN?.trim() || '', nativeReports: env.OPENTV_SENTRY_NATIVE_REPORTS === '1' };
}

export async function findTelemetryDsn(dirs) {
  const hits = [];
  async function scan(dir) {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); }
    catch (error) { if (error.code === 'ENOENT') return; throw error; }
    for (const entry of entries) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) await scan(file);
      else if (/\.(?:c|m)?js$/.test(entry.name)) {
        const match = DSN.exec(await readFile(file, 'utf8'));
        if (match) hits.push(file + ': ' + match[0].replace(/\/\/[^@]+@/, '//***@'));
      }
    }
  }
  for (const dir of dirs) await scan(dir);
  return hits;
}
