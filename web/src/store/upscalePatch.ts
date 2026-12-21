import { videoUpscaleProtocol, fluxVideo } from '../../../shared/video-upscale.ts';
import { runwayModelId } from '../../../shared/runway-id.ts';
import { atlasUpscalerId } from '../../../shared/atlas-upscaler.ts';
import type { CanvasNode, CanvasNodeData, ModelDescriptor } from '../../../shared/types.ts';

function videoUpscaleDefaults(data: Partial<CanvasNodeData>, resolution = '720p', scales?: number[]) {
  const flux = data.model === fluxVideo;
  const factor = scales?.length && !scales.includes(2) ? scales[0] : 2;
  return { mode: 'upscale', batchCount: 1, durationSec: undefined, generateAudio: false,
    resolution: flux ? undefined : resolution, outscale: flux ? data.outscale ?? factor : undefined };
}

export function initializeUpscale({ type, data }: CanvasNode, resolution: string | undefined, models: readonly ModelDescriptor[]) {
  if (type === 'video' && videoUpscaleProtocol(data.model)) {
    const model = models.find(row => row.id === data.model && row.providerId === data.providerId);
    Object.assign(data, videoUpscaleDefaults(data, resolution, model?.capabilities?.outscales));
  } else if ((data.model === runwayModelId || atlasUpscalerId(type, data)) && resolution === undefined) {
    data.resolution = type === 'video' ? '1080p' : undefined;
    if (type === 'image') data.outscale ??= 2;
  }
}

export function upscalePatch(existingNode: CanvasNode, dataPatch: Partial<CanvasNodeData>, models?: readonly ModelDescriptor[]) {
  const providerId = dataPatch.providerId ?? existingNode.data.providerId;
  if (existingNode.type === 'video' && videoUpscaleProtocol(dataPatch.model) &&
      (dataPatch.model !== existingNode.data.model || providerId !== existingNode.data.providerId)) {
    const model = models?.find(row => row.id === dataPatch.model && row.providerId === providerId);
    return { ...dataPatch, ...videoUpscaleDefaults(dataPatch, dataPatch.resolution, model?.capabilities?.outscales) };
  }
  if (dataPatch.model && dataPatch.model !== existingNode.data.model) {
    const previous = atlasUpscalerId(existingNode.type, existingNode.data);
    const upscaler = atlasUpscalerId(existingNode.type, { ...existingNode.data, ...dataPatch });
    if (existingNode.type === 'video' && videoUpscaleProtocol(existingNode.data.model)) {
      dataPatch = { ...dataPatch, outscale: undefined };
    }
    if (dataPatch.model === runwayModelId) {
      dataPatch = { ...dataPatch, batchCount: 1, resolution: undefined, outscale: dataPatch.outscale ?? 2 };
    } else if (upscaler && !previous && dataPatch.resolution === undefined) {
      dataPatch = existingNode.type === 'image'
        ? { ...dataPatch, resolution: undefined, outscale: dataPatch.outscale ?? 2 }
        : { ...dataPatch, resolution: '1080p', outscale: undefined };
    } else if (!upscaler && existingNode.data.outscale !== undefined && !Object.hasOwn(dataPatch, 'outscale')) {
      dataPatch = { ...dataPatch, outscale: undefined };
    }
  }
  return dataPatch;
}
