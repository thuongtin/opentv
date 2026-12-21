import { compatibleMusicEndpoint, isElevenLabsMusicModel } from '../../shared/compatible-capabilities.ts';
import { isArkProvider } from '../../shared/compatible-provider.ts';
import { NodeValidationError } from '../../shared/node-validation.ts';
import type { ModelDescriptor } from '../../shared/types.ts';
import { validateProviderMediaInput } from '../media/validate-media.ts';
import { readBoundedResponse } from '../projects/prism-templates.ts';
import { currentGeneration } from '../generation-tracking.ts';
import { MissingProviderCredentialsError } from './errors.ts';
import type { AudioGenerationRequest, ResolveModelContext } from './store.ts';

export function isMusicTrack(input?: ResolveModelContext): boolean {
  const mode = input?.mode?.trim();
  return (!mode || /^(text[-_]to[-_]music|music|bgm)$/i.test(mode)) &&
    (!input?.audioTrackKind || input.audioTrackKind === 'bgm') && Boolean(mode || input?.audioTrackKind);
}

export function supportsCompatibleMusic(model?: ModelDescriptor): boolean {
  return model?.modality === 'audio' && isElevenLabsMusicModel(model.id) && model.available !== false &&
    model.compatible?.protocol === 'elevenlabs-music' && model.supportedModes?.includes('text-to-music') === true;
}

// https://elevenlabs.io/docs/api-reference/music/compose
// The default output is MP3 for all documented models, including Music v2.5.
export async function sendCompatibleMusic(
  request: (url: string, init: RequestInit) => Promise<Response>,
  baseUrl: string,
  apiKey: string | undefined,
  model: ModelDescriptor,
  req: AudioGenerationRequest,
): Promise<{ buffer: Buffer; mimeType: string }> {
  const endpoint = compatibleMusicEndpoint(baseUrl);
  if (!endpoint || isArkProvider(model.providerId, baseUrl) || !supportsCompatibleMusic(model)) {
    throw new Error('This channel and model do not support music generation.');
  }
  const key = apiKey?.trim();
  if (!key || !/^[!-~]+$/.test(key)) throw new MissingProviderCredentialsError('Music generation requires a valid API key.');
  if (!req.model?.trim() || !isMusicTrack(req) || req.voice?.trim()) {
    throw new Error('Music generation requires a music track without a speech voice.');
  }
  const prompt = req.prompt.trim();
  const { maxTextLength, durations } = model.capabilities ?? {};
  if (!prompt || (maxTextLength !== undefined && Array.from(prompt).length > maxTextLength)) {
    throw new Error('Invalid music prompt.');
  }
  const seconds = req.duration;
  if (seconds !== undefined && (!Number.isFinite(seconds) || seconds < 3 || seconds > 600 ||
      (durations?.length && !durations.includes(seconds)))) {
    throw new Error('Use a supported music duration between 3 and 600 seconds.');
  }
  const body = JSON.stringify({
    prompt, model_id: model.id,
    ...(seconds !== undefined && { music_length_ms: Math.round(seconds * 1000) }),
  });
  req.signal?.throwIfAborted();
  await req.beforeDispatch?.();
  req.signal?.throwIfAborted();
  const timeout = AbortSignal.timeout(600_000);
  const signal = req.signal ? AbortSignal.any([req.signal, timeout]) : timeout;
  currentGeneration()?.move('submit');
  const response = await request(endpoint, {
    method: 'POST', redirect: 'error', signal,
    headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body,
  });
  currentGeneration()?.response(response.status);
  signal.throwIfAborted();
  const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
  if (response.status !== 200 || !['audio/mpeg', 'audio/mp3', 'application/octet-stream'].includes(type ?? '')) {
    await response.body?.cancel().catch(() => undefined);
    signal.throwIfAborted();
    throw new Error(`Music generation returned no MP3 file (HTTP ${response.status}).`);
  }
  // 600 s at 320 kbps is 24 MB, plus room for tags.
  const buffer = await readBoundedResponse(response, 32 * 1024 * 1024);
  signal.throwIfAborted();
  const invalidFile = 'Invalid music file. Expected MP3 audio.';
  // ID3 tags can precede other formats. Check for a Layer III frame after the tag.
  const offset = buffer.toString('latin1', 0, 3) === 'ID3'
    ? 10 + buffer.subarray(6, 10).reduce((size, byte) => size * 128 + byte, 0) : 0;
  if (buffer[offset] !== 0xff || (buffer[offset + 1] & 0xe6) !== 0xe2) {
    throw new Error(invalidFile);
  }
  try {
    await validateProviderMediaInput(buffer, 'audio', { signal, selfContained: true, label: 'music' });
  } catch (error) {
    signal.throwIfAborted();
    // A bad gateway response follows submission and must keep the provider failure classification.
    if (error instanceof NodeValidationError) throw new Error(invalidFile);
    throw error;
  }
  signal.throwIfAborted();
  return { buffer, mimeType: 'audio/mpeg' };
}
