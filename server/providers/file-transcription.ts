import { createHmac, randomBytes } from 'node:crypto';
import { audioTask, readCompatibleDeclaration, readTranscriptionDeclaration } from '../../shared/compatible-capabilities.ts';
import { isManualCompatibleModel } from '../../shared/compatible-provider.ts';
import { transcriptionBase, transcriptionFormat, type TranscriptionConfirmation, type TranscriptionTarget } from '../../shared/file-transcription.ts';
import type { CompatibleModelDeclaration, ModelDescriptor } from '../../shared/types.ts';
import { validateProviderMediaInput } from '../media/validate-media.ts';
import { readBoundedResponse } from '../projects/prism-templates.ts';
import { compatibleFetch, compatHeaders } from './compatible.ts';
import type { ProviderService } from './store.ts';

// Bind confirmation to the full endpoint and account without exposing a path or a key fingerprint.
const secret = randomBytes(32);
const known = /^(?:openai\/)?(?:whisper-1|gpt-4o(?:-mini)?-transcribe(?:-\d{4}-\d{2}-\d{2})?)$|^(?:groq\/)?(?:distil-whisper-large-v3-en|whisper-large-v3(?:-turbo)?)$/;

function permits(claim: CompatibleModelDeclaration) {
  return claim.available !== false && (!claim.modality || claim.modality === 'audio') &&
    (!claim.protocol || claim.protocol === 'openai-transcription') &&
    (!claim.audioTask || claim.audioTask === 'transcription') &&
    (!claim.supportedModes?.length || claim.supportedModes.some(mode => audioTask(mode) === 'transcription'));
}

function transcriptionModels(data: unknown[], custom: ModelDescriptor[], dedicated: boolean) {
  const supported = new Set<string>();
  const blocked = new Set<string>();
  for (const row of data) {
    if (!row || typeof row !== 'object' || !('id' in row) || typeof row.id !== 'string') continue;
    const id = row.id.trim();
    const claim = readTranscriptionDeclaration(row);
    if (!permits(claim)) blocked.add(id);
    else if (dedicated || known.test(id) || claim.protocol === 'openai-transcription' || claim.audioTask === 'transcription') {
      supported.add(id);
    }
  }
  for (const model of custom) {
    if (!model || typeof model.id !== 'string' || !isManualCompatibleModel(model)) continue;
    const id = model.id.trim();
    const claim = model.compatible?.declared ?? readCompatibleDeclaration(model);
    if (model.available === false || model.modality !== 'audio' || !permits(claim) ||
        (model.supportedModes?.length && !permits({ supportedModes: model.supportedModes }))) blocked.add(id);
    else if (claim.protocol === 'openai-transcription' || known.test(id)) supported.add(id);
  }
  return [...supported].filter(id => id && !blocked.has(id));
}

async function channel(providers: ProviderService, id: string) {
  const provider = (await providers.listProviders()).find(p => p.id === id);
  const base = provider && transcriptionBase(provider);
  if (!base || !provider) throw new Error('Channel unavailable');
  const key = await providers.getAgentProviderApiKey(provider);
  if (!key || !/^[!-~]+$/.test(key)) throw new Error('Channel credentials unavailable');
  const custom = provider.customModels ?? [];
  const identity = createHmac('sha256', secret)
    .update(JSON.stringify([id, provider.name, base.href, key, custom])).digest();
  const binding = (model: string) => createHmac('sha256', identity).update(model).digest('hex');
  return { base, key, name: provider.name, custom, binding };
}

async function readJson(response: Response) {
  if (response.status !== 200) {
    await response.body?.cancel();
    throw new Error('Unexpected transcription response');
  }
  const json = JSON.parse((await readBoundedResponse(response, 4 * 1024 * 1024)).toString('utf8'));
  if (!json || json.error) throw new Error('Transcription request failed');
  return json;
}

export async function transcriptionTarget(
  providers: ProviderService, providerId: string, signal: AbortSignal, confirmed?: TranscriptionConfirmation,
): Promise<TranscriptionTarget> {
  const { base, name, key, custom, binding } = await channel(providers, providerId);
  if (confirmed && (confirmed.name !== name || confirmed.host !== base.host || binding(confirmed.model) !== confirmed.binding)) {
    throw new Error('Transcription target changed');
  }
  const dedicated = base.hostname === 'openrouter.ai';
  const url = base.href + (dedicated ? '/audio/transcriptions/models' : '/models');
  const result = await readJson(await compatibleFetch(url, {
    headers: compatHeaders(key), redirect: 'error', signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
  }));
  if (!Array.isArray(result.data)) throw new Error('Invalid model catalog');
  const models = transcriptionModels(result.data, custom, dedicated).map(id => ({ id, binding: binding(id) }));
  return { providerId, name, host: base.host, models };
}

export async function transcribeFile(
  providers: ProviderService, file: File, confirmed: TranscriptionConfirmation, signal: AbortSignal,
  beforeDispatch: () => Promise<void>,
) {
  const ext = transcriptionFormat(file);
  if (!ext || confirmed?.kind !== 'audio' || confirmed.count !== 1 || typeof confirmed.providerId !== 'string' ||
      typeof confirmed.model !== 'string' || !confirmed.model || !confirmed.binding) throw new Error('Invalid transcription request');
  const bytes = await file.arrayBuffer();
  await validateProviderMediaInput(Buffer.from(bytes), 'audio', { selfContained: true, signal });
  const target = await transcriptionTarget(providers, confirmed.providerId, signal, confirmed);
  if (!target.models.some(m => m.id === confirmed.model)) throw new Error('Transcription model unavailable');
  const body = new FormData();
  body.set('model', confirmed.model);
  const type = ext === 'mp3' ? 'audio/mpeg' : ext === 'm4a' ? 'audio/mp4' : 'audio/' + ext;
  body.set('file', new Blob([bytes], { type }), 'audio.' + ext);
  const { base, key, binding } = await channel(providers, confirmed.providerId);
  if (binding(confirmed.model) !== confirmed.binding) throw new Error('Channel changed during discovery');
  signal.throwIfAborted();
  await beforeDispatch();
  signal.throwIfAborted();
  const response = await compatibleFetch(base.href + '/audio/transcriptions', {
    method: 'POST', body, headers: compatHeaders(key), redirect: 'error',
    signal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]),
  });
  const { text } = await readJson(response);
  if (typeof text !== 'string' || !text.trim()) throw new Error('Missing transcript');
  return text;
}
