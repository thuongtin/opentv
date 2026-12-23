import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NodeValidationError } from '../../shared/node-validation.ts';
import { runCommand as execFileAsync } from '../child-processes.ts';

export async function validateMp4File(file: string, ffmpeg: string, signal: AbortSignal, source = false,
  options: { selfContained?: boolean } = {}) {
  if (source) signal = AbortSignal.any([signal, AbortSignal.timeout(300_000)]);
  try {
    await execFileAsync(ffmpeg, [
      '-v', 'error', '-xerror', '-abort_on', 'empty_output',
      ...(options.selfContained ? ['-protocol_whitelist', 'file', '-format_whitelist', 'mov'] : []),
      '-f', 'mov', '-i', file, '-map', '0:V:0', '-f', 'null', '-',
    ], { signal, timeout: source ? undefined : 60_000 });
  } catch (cause) {
    signal.throwIfAborted();
    if (source) throw new NodeValidationError('Invalid source MP4. FFmpeg could not decode the input video.');
    throw new Error('Downloaded an invalid video. FFmpeg could not decode the MP4.', { cause });
  }
}

export async function validateMp4Buffer(buffer: Buffer, ffmpeg: string, signal: AbortSignal, source = false,
  options: { selfContained?: boolean } = {}): Promise<void> {
  let dir: string | undefined;
  try {
    dir = await mkdtemp(path.join(os.tmpdir(), 'opentv-probe-'));
    const file = path.join(dir, 'output.mp4');
    await writeFile(file, buffer, { signal });
    await validateMp4File(file, ffmpeg, signal, source, options);
  } catch (error) {
    if (!options.selfContained) throw error;
    signal.throwIfAborted();
    if (source) {
      if (error instanceof NodeValidationError) throw error;
      throw new NodeValidationError('Cannot validate the source MP4.');
    }
    throw new Error('Cannot validate the downloaded MP4.');
  } finally {
    if (dir) await rm(dir, { recursive: true, force: true, maxRetries: 3 }).catch(() => undefined);
  }
}
