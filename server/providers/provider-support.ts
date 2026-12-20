import type { ProviderConfig, ModelDescriptor, ModelModality } from '../../shared/types.ts';
import { isArkVideoModel } from '../../shared/compatible-provider.ts';
import { currentGeneration } from '../generation-tracking.ts';
import { MissingProviderCredentialsError } from './errors.ts';
import { DEFAULT_LOCAL_H3_URL, detectLocalVideoEngine } from './local-video.ts';
import { providerH3Model } from './local-video-models.ts';
import { localFailure } from './local-diagnostics.ts';

// Known incompatibilities are preflight failures. Marking a request as dispatched
// before these checks would leave the node waiting for a job that never existed.
export function checkProviderSupport(provider: ProviderConfig, modality: ModelModality, modelId = '') {
  const engine = provider.kind === 'local-video' ? detectLocalVideoEngine(provider) : undefined;
  const trace = currentGeneration();
  if (trace && engine) trace.localEngine = engine;
  const local = providerH3Model(provider, modelId);
  const unsupported = provider.kind === 'local-video'
    ? modality === 'audio' || (modality === 'text' && engine !== 'muse-pool') ||
      (modality === 'image' && (engine === 'h3c' || engine === 'h3-ncnn')) ||
      Boolean(local && local.modality !== modality)
    : provider.kind === 'openai-compatible' && modality === 'video'
      && !isArkVideoModel(provider.id, provider.baseUrl ?? '', modelId);
  if (unsupported) {
    const error = new MissingProviderCredentialsError(`Provider "${provider.id}" does not support ${modality} generation.`);
    if (engine) {
      trace?.resolved(modelId, provider.id, provider.kind);
      throw localFailure(error, 'unsupported');
    }
    throw error;
  }
  if (provider.kind === 'openai-compatible' && !provider.baseUrl) {
    throw new MissingProviderCredentialsError(`Provider "${provider.id}" is missing baseUrl.`);
  }
}

export function localFallback(provider: ProviderConfig, id: string, modality: ModelModality): ModelDescriptor {
  return {
    id, name: id, displayName: `${id} (Local · Free)`,
    providerId: provider.id, providerKind: 'local-video', modality,
    categories: ['local', 'free'], costTier: 'budget-10x', priceUsd: 0, priceLabel: 'Local · Free',
  };
}

// Muse Pool resolves its own default gateway; other local engines default to H3.
export function localMediaBaseUrl(provider: ProviderConfig): string | undefined {
  if (provider.baseUrl) return provider.baseUrl;
  return detectLocalVideoEngine(provider) === 'muse-pool' ? undefined : DEFAULT_LOCAL_H3_URL;
}
