import { isWorkflowSource } from '@shared/node-validation';
import type { CanvasDocument } from '@shared/types';

export function workflowTargets(canvas: CanvasDocument, nodeIds?: string[], tags?: string[]) {
  const targets = canvas.nodes.filter(node =>
    (!nodeIds || nodeIds.includes(node.id)) && !isWorkflowSource(canvas, node),
  );
  // Run All resumes an adaptation, while an explicit selection regenerates completed frames.
  const planned = !nodeIds && tags?.includes('adaptation')
    ? targets.filter(({ data }) => data.status !== 'completed' || !(data.outputText || data.outputAssets?.length))
    : targets;
  return { targets, plannedNodeIds: new Set(planned.map(node => node.id)) };
}
