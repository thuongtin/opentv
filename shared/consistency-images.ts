import { compatibleImageSpec } from './ark-image.ts';
import { modelMatchesMediaMode } from './model-capabilities.ts';
import type { ModelDescriptor, ProviderConfig } from './types.ts';

// Match the sender: only routes that accept image edits receive optional character references.
export function acceptsConsistencyImages(model: ModelDescriptor, provider: ProviderConfig) {
  return provider.kind === 'openai-compatible'
    ? !compatibleImageSpec(provider.id, provider.baseUrl ?? '', model, {}, 1).error
    : modelMatchesMediaMode(model, 'image', 'image-to-image');
}
