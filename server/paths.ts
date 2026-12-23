import { existsSync } from 'node:fs';
import path from 'node:path';

// Also valid for desktop bundles in app-server/{server,mcp,chunks}.
export const REPO_ROOT = path.resolve(import.meta.dirname, '..');

export function skillResourcesRoot(root = REPO_ROOT): string {
  // The private npm package stages its resources under dist to keep the source tree intact.
  return existsSync(path.join(root, 'skills')) ? root : path.join(root, 'dist');
}

export function mcpArgs(root = REPO_ROOT): string[] {
  return import.meta.url.endsWith('.mjs')
    ? [path.join(root, 'mcp', 'index.mjs')]
    : ['--experimental-strip-types', path.join(root, 'mcp', 'index.ts')];
}

export function cliArgs(root = REPO_ROOT, packaged = import.meta.url.endsWith('.mjs')): string[] {
  return packaged
    ? [path.join(root, 'cli', 'index.mjs')]
    : ['--experimental-strip-types', path.join(root, 'cli', 'index.ts')];
}
