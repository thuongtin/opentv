import { videoUpscaleProtocol } from './video-upscale.ts';
import { collectConsumedNodeMediaRefs } from './node-validation.ts';
import type { CanvasDocument, CanvasNode, ProjectMetadata, VideoOrder } from './types.ts';

type ProjectInputs = Pick<ProjectMetadata, 'aspectRatio' | 'entities'>;

declare module './types.ts' {
  interface VideoOrder {
    /** Request settings at submission. See `videoOrderInputKey`. */
    inputKey?: string;
    /** Job ID of a new order the user confirmed while this one was still unconfirmed.
     * This order stays recoverable, but runs no longer check it and its video
     * does not replace the newer result. */
    supersededBy?: string;
  }
}

// The order a run checks for this node. A superseded order stays recoverable
// from Jobs, but runs no longer check it.
export function outstandingVideoOrder(project: Pick<ProjectMetadata, 'videoOrders'>, canvasId: string, nodeId: string) {
  return project.videoOrders?.findLast(order => order.canvasId === canvasId && order.nodeId === nodeId &&
    !order.supersededBy && (order.status === 'pending' || order.status === 'succeeded'));
}

function modelKey(model?: string) {
  return model?.trim().replace(/^opendesign:/i, '').toLowerCase() || undefined;
}

/**
 * Request settings that change what a video order generates: model, mode,
 * duration, resolution, aspect ratio, native audio and the consumed frames or reference media.
 * The prompt is excluded, so a rerun with an edited prompt still only checks the
 * original order. The key is stored on the order and compared on the next run.
 */
export function videoOrderInputKey(project: ProjectInputs, canvas: CanvasDocument | undefined, node: CanvasNode): string {
  const { model, mode, durationSec, resolution, aspectRatio, generateAudio } = node.data;
  const media = collectConsumedNodeMediaRefs(canvas, node, { entities: project.entities })
    .map(ref => [ref.sourceProjectId ?? '', ref.kind, ref.relativePath]);
  const protocol = videoUpscaleProtocol(model);
  if (protocol) {
    // Keep signed URLs out of receipts. The server separately binds the full URL to confirmation.
    let link = 0;
    const url = protocol === 'openrouter-video-upscale' && typeof node.data.videoUpscaleUrl === 'string' ? node.data.videoUpscaleUrl : '';
    for (const char of url) link = Math.imul(link ^ char.charCodeAt(0), 16777619) >>> 0;
    return JSON.stringify([node.data.providerId, protocol, model, mode, resolution, node.data.outscale, 'source', media, link]);
  }
  // Record the role and order without retaining signed links on the receipt.
  const links = Array.isArray(node.data.referenceLinks) ? node.data.referenceLinks.map((link, index) => {
    let hash = 2166136261;
    for (const c of String(link?.url)) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
    return [index, link?.kind, hash];
  }) : [];
  return JSON.stringify([
    modelKey(model) ?? '', mode?.trim().toLowerCase() ?? '', durationSec ?? 5, resolution?.trim().toLowerCase() ?? '',
    aspectRatio ?? project.aspectRatio ?? '9:16', media, generateAudio ?? false, ...(links.length ? [links] : []),
  ]);
}

/**
 * Whether the node now requests something other than the order. Orders created
 * before the key was stored only compare an explicitly selected model.
 */
export function videoOrderInputsChanged(
  order: Pick<VideoOrder, 'inputKey' | 'take' | 'compatible'>,
  project: ProjectInputs,
  canvas: CanvasDocument | undefined,
  node: CanvasNode,
): boolean {
  if (order.compatible && node.data.providerId && node.data.providerId !== order.compatible.providerId) return true;
  if (order.inputKey) return order.inputKey !== videoOrderInputKey(project, canvas, node);
  const current = modelKey(node.data.model);
  return Boolean(current && current !== modelKey(order.take?.modelId));
}
