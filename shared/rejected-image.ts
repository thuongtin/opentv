import { collectConsumedNodeMediaRefs } from './node-validation.ts';
import type { CanvasDocument, CanvasNode, StoryEntity } from './types.ts';

declare module './types.ts' {
  interface CanvasNodeData {
    rejectedImage?: { key: string; digest?: string };
  }
  interface VideoOrder {
    imageInputs?: CanvasNodeData['rejectedImage'];
  }
}

export function imageInputKey(
  canvas: CanvasDocument | null | undefined,
  node: CanvasNode,
  entities?: readonly StoryEntity[],
  plannedUpstreamNodeIds?: ReadonlySet<string>,
) {
  const images = collectConsumedNodeMediaRefs(canvas ?? undefined, node, { entities, plannedUpstreamNodeIds })
    .filter(ref => ref.kind === 'image')
    .map(ref => {
      const relativePath = ref.relativePath.trim().replaceAll('\\', '/').replace(/^\/+/, '');
      return JSON.stringify([ref.sourceProjectId, relativePath]);
    });
  return JSON.stringify([...new Set(images)].sort());
}

export function imageInputSnapshot(canvas: CanvasDocument, node: CanvasNode, entities?: readonly StoryEntity[], digest?: string) {
  const key = imageInputKey(canvas, node, entities);
  return key === '[]' ? undefined : { key, digest };
}

type ImageSnapshot = CanvasNode['data']['rejectedImage'];

export function sameImageInputs(rejected: ImageSnapshot, current: ImageSnapshot) {
  return !!rejected && !!current && rejected.key !== '[]' &&
    (rejected.key === current.key || (!!current.digest && current.digest === rejected.digest));
}

export function unchangedRejectedImage(
  canvas: CanvasDocument | null | undefined,
  node: CanvasNode,
  entities?: readonly StoryEntity[],
  plannedUpstreamNodeIds?: ReadonlySet<string>,
) {
  const rejected = node.data.rejectedImage;
  return !!rejected && rejected.key !== '[]' &&
    rejected.key === imageInputKey(canvas, node, entities, plannedUpstreamNodeIds);
}
