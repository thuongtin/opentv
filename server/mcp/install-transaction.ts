import { readdir, rmdir } from 'node:fs/promises';
import path from 'node:path';
import { decode, hash, readBytes } from '../agent-models/engine/io.ts';
import { Transaction, type Change } from '../agent-models/engine/transaction.ts';
import type { OpenTvInstallState } from './hosts.ts';

// MCP and model switching share the user's configuration lock. Their journals
// and backup lifetimes are independent, including when OPENTV_HOME is custom.
export class InstallTransaction extends Transaction {
  installState: string;

  constructor(home: string) {
    super(home, path.join(home, 'mcp-install'));
    this.privateMode = 'required';
    this.installState = path.join(home, 'install-state.json');
  }

  protected override async retainedSnapshots() {
    const state = await readBytes(this.installState);
    if (!state) return [];
    const { hosts } = JSON.parse(decode(state)) as OpenTvInstallState;
    return Object.values(hosts ?? {}).flatMap(record => record.snapshot ? [record.snapshot] : []);
  }

  async original(file: string, name: string) {
    if (!/^[a-f0-9]{64}-[a-f0-9]{64}$/.test(name) || !name.startsWith(hash(file) + '-')) {
      throw new Error('Invalid MCP snapshot');
    }
    return this.snapshot(name);
  }

  async apply(changes: Change[]) {
    const changed = changes.filter(({ before, after }) =>
      before === null || after === null || !before.equals(Buffer.from(after)));
    if (!changed.length) return;
    if (new Set(changed.map(c => c.file)).size !== changed.length) throw new Error('Overlapping MCP destinations');
    await this.commit({}, {}, changed.map(change => ({ ...change, private: true })));
  }
}

export const jsonText = (value: unknown) => JSON.stringify(value, null, 2) + '\n';

export async function change(file: string, after: string | Buffer | null): Promise<Change> {
  return { file, before: await readBytes(file), after };
}

export async function stageSkill(src: string, target: string, marker: object) {
  const skills = await import('./skill-target.ts');
  return skills.stageSkill(src, target, marker);
}

// Only prune empty directories. Files appearing after the plan are untouched.
export async function pruneSkill(root: string) {
  for (const entry of await readdir(root, { withFileTypes: true }).catch(() => [])) {
    if (entry.isDirectory()) await pruneSkill(path.join(root, entry.name));
  }
  await rmdir(root).catch(() => {});
}
