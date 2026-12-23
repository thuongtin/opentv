import os from 'node:os';
import path from 'node:path';

export function velaUserHome(env: NodeJS.ProcessEnv): string {
  const envHome = process.platform === 'win32' ? env.USERPROFILE : env.HOME;
  return envHome?.trim() || os.homedir();
}

export function sharedVelaHome(env: NodeJS.ProcessEnv): string {
  const home = velaUserHome(env);
  if (process.platform === 'darwin') {
    return path.join(home, 'Library', 'Application Support', 'OpenDesign', 'account', 'credentials');
  }
  if (process.platform === 'win32') {
    return path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'OpenDesign', 'account', 'credentials');
  }
  const xdg = env.XDG_DATA_HOME && path.isAbsolute(env.XDG_DATA_HOME)
    ? env.XDG_DATA_HOME
    : path.join(home, '.local', 'share');
  return path.join(xdg, 'OpenDesign', 'account', 'credentials');
}
