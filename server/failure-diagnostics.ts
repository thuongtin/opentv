import type { GenerationFinished, WorkflowRunFinished } from './tracking-inputs.ts';

const nodeTypes = new Set(['text', 'script', 'director', 'image', 'video', 'audio', 'editor', 'stage3d']);
const workflowStages = new Set(['preflight', 'prepare', 'queue', 'submit', 'generate', 'save']);

function failureReason(error: unknown) {
  const code = error instanceof Error && 'code' in error ? error.code : undefined;
  switch (code) {
    case 'SCULTA_INPUT': return 'missing_input';
    case 'SCULTA_UNAVAILABLE': return 'engine_unavailable';
    case 'SCULTA_UNSUPPORTED': return 'unsupported';
    case 'SCULTA_PROCESS': case 'process': return 'process';
    case 'LOCAL_OUTPUT_INVALID': return 'invalid_output';
    case 'ENOSPC': case 'EDQUOT': return 'disk_full';
    case 'EPERM': case 'EACCES': case 'EROFS': return 'permission';
    case 'ENOENT': return 'missing_file';
    case 'local_image_engine_not_ready': return 'engine_not_ready';
    case 'local_image_endpoint_unsupported': return 'endpoint_unsupported';
    case 'local_image_invalid_request': return 'invalid_request';
    case 'local_image_connection_failed': return 'connection_failed';
    default: return 'other';
  }
}

export function scultaFailure(input: GenerationFinished) {
  const stage = input.scultaStage;
  if (input.outcome !== 'failure' || input.nodeType !== 'stage3d' || input.modelProvider !== 'sculta' ||
    !(stage === 'build' || stage === 'render' || stage === 'save')) return {};
  return { failure_stage: stage, failure_reason: failureReason(input.error) };
}

export function workflowFailure(input: WorkflowRunFinished) {
  if (input.outcome !== 'failure') return {};
  const { failureStage, failedNodeType, failedGenerationId } = input;
  return {
    failure_stage: failureStage && workflowStages.has(failureStage) ? failureStage : 'workflow',
    failure_reason: failureReason(input.error),
    ...(failedGenerationId && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(failedGenerationId)
      ? { failed_generation_id: failedGenerationId } : {}),
    ...(failedNodeType && nodeTypes.has(failedNodeType) ? { failed_node_type: failedNodeType } : {}),
  };
}
