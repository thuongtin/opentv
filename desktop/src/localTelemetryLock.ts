// Self-built packages (update channel `none`) are private builds of a fork.
// Force every upstream reporting path off before the tracker, crash reporter
// or sidecar reads the environment: Tracert, Sentry diagnostics and the
// sidecar's own tracking all honour these two variables and lock the
// settings toggles. Signed `stable` and `test` releases keep their consent flow.
export function lockLocalBuildTelemetry(channel: string, env: Record<string, string | undefined>) {
  if (channel !== 'none') return false;
  env.OPENTV_TELEMETRY = '0';
  env.DO_NOT_TRACK = '1';
  delete env.OPENTV_TRACERT_ENV;
  delete env.OPENTV_TRACERT_ENDPOINT;
  return true;
}
