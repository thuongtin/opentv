import type { TranscriptionConfirmation, TranscriptionTarget } from '@shared/file-transcription';
import { apiRequest } from './client';

export const fileTranscriptionApi = {
  transcriptionTarget(providerId: string, signal: AbortSignal) {
    return apiRequest<TranscriptionTarget>('/file-transcription/models?providerId=' + encodeURIComponent(providerId),
      { signal, cache: 'no-store', redirect: 'error' });
  },

  transcribeFile(file: File, confirmation: TranscriptionConfirmation, signal: AbortSignal) {
    const body = new FormData();
    body.set('confirmation', JSON.stringify(confirmation));
    body.set('file', file);
    return apiRequest<{ text: string }>('/file-transcription', { method: 'POST', body, signal, redirect: 'error' });
  },
};
