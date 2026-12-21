import { compatibleImageSpec } from '../../shared/ark-image.ts';
import type { CanvasNodeData, ModelCatalogWarning, ModelDescriptor, ProviderConfig } from '../../shared/types.ts';
import { compatibleModelAdvice } from '../../shared/model-alternatives.ts';
import { bilingualModelAdvice } from '../../shared/model-advice-copy.ts';
import { checkCompatibleLimits } from './provider-support.ts';
import type { ResolveModelContext } from './store.ts';
import { ModelUnavailableError } from './errors.ts';

export function assertCompatibleImage(
  model: ModelDescriptor, provider: ProviderConfig, params: Partial<CanvasNodeData>, paths: string[] | undefined,
  providers: ProviderConfig[], snapshot: { models: ModelDescriptor[]; warnings: ModelCatalogWarning[] } | undefined,
  context: Pick<ResolveModelContext, 'imagePaths' | 'consistencyImagePaths'>,
) {
  const images = paths?.length;
  const spec = compatibleImageSpec(provider.id, provider.baseUrl ?? '', model, params, images);
  const advice = spec.error && snapshot && compatibleModelAdvice(model, provider, {
    modality: 'image', data: params, images,
    directImages: context.imagePaths?.length ?? (paths ? 0 : undefined), lockedImages: context.consistencyImagePaths?.length,
  }, {
    models: snapshot.models, providers, warnings: snapshot.warnings,
    signedIn: snapshot.models.some(m => m.providerKind === 'opendesign-account'),
  });
  if (advice && advice.alternatives?.length) {
    const detail = advice.failure.code === 'unsupported_spec' ? spec.error : undefined;
    const message = bilingualModelAdvice(advice, provider);
    throw new ModelUnavailableError(model.id, detail ? [detail, message].join(' ') : message,
      advice.alternatives.map(m => m.id), advice);
  }
  checkCompatibleLimits(model, { referenceImages: paths });
  if (spec.error) throw new ModelUnavailableError(model.id, spec.error);
  return spec.edit;
}
