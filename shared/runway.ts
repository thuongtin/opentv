import { magnificVideo, videoUpscaleCapabilities } from './video-upscale.ts';
import { runwayModelId } from './runway-id.ts';
import type { CanvasNodeData, ModelDescriptor } from './types.ts';

export const runwayUrl = 'https://api.dev.runwayml.com/v1';
export { runwayUpscaler } from './runway-id.ts';
// The settings UI generates hyphenated slugs, including "runway" for existing Veo providers.
export const runwayProviderId = 'runway_upscale';
export const runwayModel: ModelDescriptor = {
  id: runwayModelId, name: 'Magnific Precision Upscaler v2',
  displayName: 'Runway · Magnific Precision Upscaler v2', modality: 'image',
  providerId: runwayProviderId, providerKind: 'runway', costTier: 'standard',
  categories: ['IMAGE-UPSCALE'], supportedModes: ['upscale'], supportsReferenceImages: true,
  capabilities: { outscales: [2, 4, 8, 16] },
};

const protocol = 'runway-video-upscale';
export const runwayVideoModel: ModelDescriptor = {
  id: magnificVideo, name: 'Magnific Creative', displayName: 'Runway · Magnific Creative',
  providerId: runwayProviderId, providerKind: 'runway', costTier: 'standard', modality: 'video',
  compatible: { source: 'known', protocol, declared: { protocol }, audioControl: 'unsupported' },
  categories: ['VIDEO-UPSCALE'], supportedModes: ['upscale'], capabilities: videoUpscaleCapabilities(magnificVideo, { protocol }),
};

export function usesRunway(data: Pick<CanvasNodeData, 'model' | 'providerId'>) {
  return data.providerId?.trim() === runwayProviderId || data.model?.trim() === runwayModelId;
}

export interface UpscaleReview {
  channel: string;
  host: string;
  scale: number;
  width: number;
  height: number;
  binding: string;
  order: string;
  retry?: string;
  // Only confirmRun copies an explicitly selected retry into the dispatch request.
  confirmedRetry?: string;
  resume?: true;
}
