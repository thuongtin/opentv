import { alternativeInputs, alternativeSettings } from '../../shared/alternative-inputs.ts';
export { pendingMediaNodes } from '../../shared/alternative-inputs.ts';
import { compatibleModelAdvice, type AlternativeCatalog } from '../../shared/model-alternatives.ts';
import { bilingualModelAdvice } from '../../shared/model-advice-copy.ts';
import { compatibleModelForChecks } from '../../shared/compatible-failure.ts';
import { acceptsConsistencyImages } from '../../shared/consistency-images.ts';
import type { CanvasDocument, CanvasNode, ModelDescriptor, ProjectMetadata, ProviderConfig } from '../../shared/types.ts';
import type { BlockedNode } from './account-models.ts';

export function compatibleBlock(
  node: CanvasNode, canvas: Pick<CanvasDocument, 'nodes' | 'edges' | 'consistencyLock'> | undefined,
  provider: ProviderConfig, model: ModelDescriptor | undefined, catalog: AlternativeCatalog,
  catalogError: boolean, planned: ReadonlySet<string>,
  project?: Pick<ProjectMetadata, 'aspectRatio' | 'entities'>,
): BlockedNode | undefined {
  const { id, type, data } = node;
  if (type !== 'image' && type !== 'video' && type !== 'audio') return;
  const settings = alternativeSettings(node, project?.aspectRatio);
  const includeLocks = Boolean(type === 'image' && canvas?.consistencyLock?.locked && model &&
    acceptsConsistencyImages(compatibleModelForChecks(model, provider), provider));
  const advice = compatibleModelAdvice(model, provider, {
    modality: type, data: settings, ...alternativeInputs(node, canvas, planned, project?.entities, includeLocks),
  }, catalog, catalogError);
  // Input validation reports unwired sources separately.
  if (!advice || advice.failure.code === 'missing_source') return;
  const reason = bilingualModelAdvice(advice, provider);
  const size = advice.failure.code === 'unsupported_spec' && settings.aspectRatio && settings.resolution
    ? `${settings.aspectRatio} ${settings.resolution} ` : '';
  return { nodeId: id, label: data.label, modality: type, ...advice, reason: size + reason };
}
