import { isArkProvider } from './compatible-provider.ts';
import type { ProviderConfig } from './types.ts';

export const maxTranscriptionBytes = 25_000_000;
export const audioExtensions = ['wav', 'mp3', 'm4a', 'flac', 'ogg', 'webm'] as const;

export interface TranscriptionTarget {
  providerId: string;
  name: string;
  host: string;
  models: { id: string; binding: string }[];
}

export interface TranscriptionConfirmation extends Omit<TranscriptionTarget, 'models'> {
  model: string;
  binding: string;
  kind: 'audio';
  count: 1;
}

export function transcriptionBase(provider: ProviderConfig) {
  const { baseUrl, id } = provider;
  if (!provider.enabled || provider.kind !== 'openai-compatible' || !baseUrl ||
      !provider.hasApiKey || isArkProvider(id, baseUrl)) return;
  const url = URL.parse(baseUrl);
  if (!url || !['https:', 'http:'].includes(url.protocol) || url.username || url.password || /[?#]/.test(url.href)) return;
  const path = url.pathname.replace(/\/+$/, '');
  url.pathname = path || (url.hostname === 'api.groq.com' ? 'openai/v1'
    : url.hostname === 'openrouter.ai' ? 'api/v1' : 'v1');
  return url;
}

export function transcriptionFormat(file: File) {
  const ext = file.name.split('.').pop()?.toLowerCase();
  if (!file.size || file.size > maxTranscriptionBytes || !file.name.includes('.')) return;
  const type = file.type.split(';', 1)[0].trim().toLowerCase();
  // Browsers may report a container type before the server has checked its tracks.
  const container = (ext === 'webm' && type === 'video/webm') || (ext === 'm4a' && type === 'video/mp4') ||
    (ext === 'ogg' && (type === 'application/ogg' || type === 'video/ogg'));
  if (type && !container && !type.startsWith('audio/') && type !== 'application/octet-stream') return;
  return audioExtensions.find(value => value === ext);
}
