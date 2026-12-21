import { existsSync } from 'node:fs';
import path from 'node:path';
import { readLocalEnvValues, resolveOpenTvConfigPath } from '../../server/config-path.ts';
import { OpenTvTrackingClient } from '../../server/tracking.ts';
import { lockLocalBuildTelemetry } from './localTelemetryLock.ts';

declare const __OPENTV_UPDATE_CHANNEL__: string;

// Never forward free-form prerelease/build labels from a manifest or local file.
export function releaseVersion(value?: string) {
  const version = desktopVersion(value);
  return version?.includes('-') ? undefined : version;
}

// Keep the official candidate suffix for health attribution only. Update
// targets and install confirmation still require a stable releaseVersion.
export function desktopVersion(value?: string) {
  return typeof value === 'string' && /^v?\d{1,9}\.\d{1,9}\.\d{1,9}(?:-test\.\d{1,9})?$/.test(value)
    ? value.replace(/^v/, '') : undefined;
}

export function createDesktopTracker(appRoot: string, version: string, candidateHome?: string) {
  // Lock the live environment before the crash reporter and sidecar inherit it.
  const live = process.env;
  const channel = typeof __OPENTV_UPDATE_CHANNEL__ === 'undefined' ? 'none' : __OPENTV_UPDATE_CHANNEL__;
  lockLocalBuildTelemetry(channel, live);
  const env = { ...readLocalEnvValues(appRoot), ...live };
  lockLocalBuildTelemetry(channel, env);
  if (typeof __OPENTV_UPDATE_CHANNEL__ === 'undefined') env.OPENTV_DEV_MODE = '1';
  // A recovered session can create the shared identity before the sidecar starts.
  // Use the same packaged first-touch marker search order as the sidecar.
  if (!env.OPENTV_INSTALL_ATTRIBUTION_FILE?.trim()) {
    env.OPENTV_INSTALL_ATTRIBUTION_FILE = [
      path.join(appRoot, 'shared', 'install-attribution.json'),
      path.join(path.dirname(appRoot), 'install-attribution.json'),
    ].find(file => existsSync(file));
  }
  return new OpenTvTrackingClient({
    appVersion: desktopVersion(version) ?? 'unknown',
    configFilePath: resolveOpenTvConfigPath({ appRoot, candidateHome, env }),
    env,
    batchSize: 1,
  });
}
