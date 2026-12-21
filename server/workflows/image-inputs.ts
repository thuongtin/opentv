import { isSafeRelativeAssetPath } from '../../shared/asset-urls.ts';
import { NodeValidationError, normalizeImageMode } from '../../shared/node-validation.ts';
import type { AspectRatio, AssetRef, CanvasNode } from '../../shared/types.ts';
import type { explicitFrameIssue } from '../../shared/video-frames.ts';
import { resolveInputAsset, type ProjectAccess } from '../projects/source-access.ts';
import type { ProjectStore } from '../projects/store.ts';

export interface NodeModelValidationContext {
  videoInputs?: { image?: string; lastImage?: string; referenceImages: string[]; video?: string; references?: import('../../shared/video-references.ts').VideoReferences };
  referenceReview?: import('../../shared/video-references.ts').ReferenceReview;
  requireProvider?: boolean;
  resolvedMask?: { path: string; route: string };
  imagePaths?: string[];
  consistencyImagePaths?: string[];
  missingImageInput?: boolean;
  aspectRatio?: AspectRatio;
  mode?: string;
  audioTrackKind?: 'voiceover' | 'bgm' | 'sfx';
  frameIssue?: ReturnType<typeof explicitFrameIssue>;
  hasFirstFrame?: boolean;
  hasLastFrame?: boolean;
  hasReferenceImages?: boolean;
  hasVideoInput?: boolean;
  hasAudioInput?: boolean;
}

export async function resolveImageMask(store: ProjectStore, projectId: string, node: CanvasNode,
  first: AssetRef | undefined, paths: ReadonlySet<string>, canAccessProject?: ProjectAccess) {
  const mask = node.data.imageMask;
  if (node.type !== 'image' || mask === undefined) return;
  if (!mask || !isSafeRelativeAssetPath(mask.relativePath) || !mask.relativePath.startsWith('assets/') ||
      !mask.route || !first || mask.source !== first.relativePath || mask.sourceProjectId !== first.sourceProjectId ||
      mask.imageCount !== paths.size || [...paths].some(path => path.startsWith('__planned_image__:')) ||
      !node.data.providerId || !node.data.model ||
      normalizeImageMode(node.data.mode) !== 'image-to-image') {
    throw new NodeValidationError('Check the source and reattach the PNG mask.');
  }
  return { path: await resolveInputAsset(store, projectId, mask.relativePath, canAccessProject), route: mask.route };
}
