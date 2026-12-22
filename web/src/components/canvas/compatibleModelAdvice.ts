import { alternativeInputs, alternativeSettings } from '../../../../shared/alternative-inputs.ts';
import { compatibleImageSpec } from '../../../../shared/ark-image.ts';
import { compatibleModelForChecks } from '../../../../shared/compatible-failure.ts';
import { acceptsConsistencyImages } from '../../../../shared/consistency-images.ts';
import { compatibleModelAdvice, findModelAlternatives } from '../../../../shared/model-alternatives.ts';
import type { ModelDescriptor, ProviderConfig } from '../../../../shared/types.ts';
import { compatibleBlockReason, describeCompatibleFailure } from '../../i18n/provider-failures.ts';
import type { EvaluateNodeModelAvailabilityInput } from './nodeModelAvailability.ts';

// The canvas still decides whether the model is available. Only add advice to an existing block.
export function compatibleCanvasBlock(
  input: EvaluateNodeModelAvailabilityInput, model: ModelDescriptor, provider?: ProviderConfig,
) {
  const { node, nodeModality, models, providers, accountStatus, modelsStatus, modelWarnings, isZh } = input;
  const data = alternativeSettings(node, input.projectAspectRatio);
  const includeLocks = Boolean(node.type === 'image' && input.canvas?.consistencyLock?.locked && provider &&
    acceptsConsistencyImages(compatibleModelForChecks(model, provider), provider));
  const inputs = alternativeInputs(node, input.canvas, input.plannedNodeIds, input.entities, includeLocks);
  if (model.available !== false) {
    const { error } = compatibleImageSpec(model.providerId, provider?.baseUrl ?? '', model, data, inputs.images);
    if (!error) return;
    if (!provider) return { reason: error };
  }
  if (!provider) return;
  const catalog = {
    models, providers, warnings: modelWarnings, preferredModelId: input.preferredModelId,
    incomplete: !input.modelsLoaded || (modelsStatus !== undefined && modelsStatus !== 'ready'),
    signedIn: Boolean(accountStatus?.signedIn && !accountStatus.workspaceConfirmationRequired && !accountStatus.error),
  };
  const request = { modality: nodeModality, data, ...inputs };
  const advice = compatibleModelAdvice(model, provider, request, catalog);
  if (!advice) {
    const reason = compatibleBlockReason({ provider, model, ...request, warnings: [] }, isZh);
    return reason ? { reason } : undefined;
  }
  const reason = describeCompatibleFailure(advice, provider, isZh);
  // Preserve the existing disabled-model action, restricted to this channel.
  if (advice.failure.code === 'disabled' && !catalog.incomplete && provider.enabled) {
    const same = models.filter(item => item.providerId === provider.id && item.modality === nodeModality);
    const [candidate] = findModelAlternatives({ ...request, data: { ...data, model: model.id, providerId: provider.id } },
      { ...catalog, models: same });
    return { ...advice, reason, suggestedModel: same.find(item => item.id === candidate?.id) };
  }
  return { ...advice, reason };
}
