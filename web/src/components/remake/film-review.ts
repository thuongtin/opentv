import { isInputImageRejection } from '../../../../shared/content-policy.ts';
import { unchangedRejectedImage } from '../../../../shared/rejected-image.ts';
import type { AdaptProductionSettings, CanvasDocument, CanvasEdge, CanvasNode, CanvasNodeData, ScriptShot, StoryEntity } from '../../../../shared/types.ts';

export const directVideoNotice = '纯文生视频不使用参考图，会跳过首帧检查。跨段的人物外观和动作可能不连贯。';

export function reviewOptions(mode: string) {
  return { autoFilmReview: mode === 'review' || mode === 'retake', autoRetake: mode === 'retake' };
}

export function reviewNotice(settings: AdaptProductionSettings) {
  if (!settings.autoFilmReview) return '';
  return '自动审片会调用视频理解模型，可能产生费用。' + (settings.autoRetake
    ? '仅生成全片时，整集最多多拍一段，额外计费。只在复审通过后自动换用。'
    : '不会自动重拍。');
}

export function shotPolicy(canvas: CanvasDocument | null, entities: StoryEntity[] | undefined, isSafetyError: (text: string) => boolean) {
  const imageBlocked = (node: CanvasNode) => unchangedRejectedImage(canvas, node, entities);
  function needsRevision(node?: CanvasNode) {
    if (node?.data.status !== 'error') return false;
    const { errorCode, errorMessage = '', rejectedImage } = node.data;
    if (errorCode === 'input_image_rejected' || isInputImageRejection(errorMessage)) {
      return !rejectedImage || imageBlocked(node);
    }
    return isSafetyError(errorMessage);
  }
  return { imageBlocked, needsRevision };
}

export function hasRevisionFrame(script?: ScriptShot, frame?: CanvasNode) {
  const image = frame?.data.outputAssets?.[0];
  return script?.imageNodeId === frame?.id && frame?.data.status === 'completed' &&
    !frame.data.stale && image?.kind === 'image' && !image.sourceProjectId;
}

export function supportsRevision(number: number, direct: boolean,
  data: Pick<CanvasNodeData, 'inputAssets' | 'mode' | 'errorCode' | 'errorMessage'> | undefined, edges: CanvasEdge[], hasFrame: boolean) {
  if (!data || data.inputAssets?.length) return false;
  // Director adjustments only rewrite the prompt. A rejected frame must change first.
  if (data.errorCode === 'input_image_rejected' || isInputImageRejection(data.errorMessage ?? '')) return false;
  const inputs = edges.filter(e => e.target === 'adapt-shot-' + number + '-vid');
  return direct ? data.mode === 'text-to-video' && !inputs.length :
    hasFrame && (!data.mode || ['image-to-video', 'first-frame'].includes(data.mode)) &&
      inputs.length === 1 && inputs[0].source === 'adapt-shot-' + number + '-img' &&
      (!inputs[0].targetHandle || ['in', 'first_frame'].includes(inputs[0].targetHandle));
}

// A failed retake can leave the previous asset visible. Only use observations
// tied to the current completed take, including after switching take history.
export function currentObservation<T extends { assetId: string }>(
  data: Pick<CanvasNodeData, 'status' | 'stale' | 'outputAssets'> | undefined,
  observation: T | undefined,
): T | undefined {
  if (data?.status !== 'completed' || data.stale || !observation?.assetId ||
      data.outputAssets?.[0]?.id !== observation.assetId) return;
  return observation;
}

export function seekFilm(video: Pick<HTMLVideoElement, 'currentTime' | 'duration' | 'pause' | 'scrollIntoView'> | null, seconds: number) {
  if (!video || !Number.isFinite(seconds)) return;
  video.pause();
  const max = Number.isFinite(video.duration) ? video.duration : Infinity;
  video.currentTime = Math.max(0, Math.min(seconds, max));
  video.scrollIntoView({ block: 'center' });
}

export function revisionFromIssue(issue: { shotNumber?: number; suggestion: string; reason: string }, count: number) {
  const number = issue.shotNumber;
  if (!number || !Number.isInteger(number) || number < 1 || number > count) return;
  // The director's existing editable notes field accepts 300 characters.
  return { number, note: [issue.suggestion.trim(), issue.reason.trim()].filter(Boolean).join('\n').slice(0, 300) };
}
