import { compatibleFailure, type CompatibleFailure } from './compatible-failure.ts';
import { arkImageFeatures, compatibleImageSpec } from './ark-image.ts';
import { acceptsConsistencyImages } from './consistency-images.ts';
import { atlasUpscaler } from './atlas-upscaler.ts';
import { isArkProvider, requiresCompatibleKey, unsupportedRunwayRatio } from './compatible-provider.ts';
import {
  canonicalizeAudioRequest, canonicalizeImageMode, canonicalizeVideoMode,
  findResolutionMatch, getAllowedAspectRatios, getAllowedDurations, getAllowedResolutions, isModelAvailable,
  openDesignModelSupportsRequest, speechVoicePatch, speechVoiceState,
} from './model-capabilities.ts';
import { validUpscaleSpec } from './model-presets.ts';
import { referenceIssue, referenceProtocol, unsupportedReferenceOptions } from './video-references.ts';
import { videoSourceUrl, videoUpscaleProtocol } from './video-upscale.ts';
import { runwayProviderId, runwayUrl } from './runway.ts';
import type {
  CanvasNodeData, ModelCatalogWarning, ModelDescriptor, ModelModality, ProviderConfig,
} from './types.ts';

export interface AlternativeRequest {
  modality: ModelModality;
  data: Partial<CanvasNodeData>;
  /** Undefined when the caller cannot see upstream connections. */
  images?: number;
  /** Direct sources exclude optional consistency references, which cannot satisfy an edit-only model. */
  directImages?: number;
  /** Additional distinct references available to candidates, even if the current model ignores them. */
  lockedImages?: number;
  videos?: number;
  audio?: number;
  firstFrame?: boolean;
  lastFrame?: boolean;
}

export interface AlternativeCatalog {
  models: readonly ModelDescriptor[];
  providers: readonly ProviderConfig[];
  signedIn: boolean;
  warnings?: readonly ModelCatalogWarning[];
  preferredModelId?: string;
  /** An incomplete snapshot or an unknown input set cannot establish that no model matches. */
  incomplete?: boolean;
}

export interface ModelAlternative {
  id: string;
  providerId: string;
  displayName: string;
  providerName: string;
  billing: 'account' | 'provider';
  editModeRequired?: boolean;
}

export interface ModelAdvice {
  failure: CompatibleFailure;
  /** Absent for errors that cannot be solved by changing the model. */
  alternatives?: ModelAlternative[];
}

function requestedMode(request: AlternativeRequest, images = request.images) {
  const { modality, data } = request;
  if (modality === 'image') {
    const mode = canonicalizeImageMode(data.mode);
    return images && mode !== 'upscale' ? 'image-to-image' : mode ?? 'text-to-image';
  }
  if (modality === 'video') return canonicalizeVideoMode(data.mode) ?? (images ? 'image-to-video' : 'text-to-video');
  if (modality === 'audio') return canonicalizeAudioRequest(data.mode, data.audioTrackKind) ?? 'text-to-speech';
}

function providerReady(provider: ProviderConfig, model: ModelDescriptor, catalog: AlternativeCatalog) {
  if (!provider.enabled || provider.credentialError) return false;
  if (catalog.warnings?.some(w => (!w.providerId || w.providerId === provider.id) &&
      (!w.modality || w.modality === model.modality) && w.code !== 'text_catalog_failed' &&
      w.code !== 'missing_runtime_key' && !(w.code === 'provider_catalog_failed' && model.compatible?.source === 'manual'))) return false;
  if (provider.kind === 'opendesign-account') return catalog.signedIn;
  if (provider.kind === 'openai-compatible') {
    if (!provider.baseUrl?.trim()) return false;
    if (model.modality !== 'video' && !requiresCompatibleKey(provider.id, provider.baseUrl) && model.compatible?.protocol !== 'elevenlabs-sfx' &&
        model.compatible?.protocol !== 'elevenlabs-music') return true;
  } else if (provider.kind === 'runway') {
    if (provider.id !== runwayProviderId || provider.baseUrl !== runwayUrl ||
        model.compatible?.protocol !== 'runway-video-upscale') return false;
  } else if (provider.kind !== 'atlascloud') return false;
  return Boolean(provider.hasApiKey || provider.apiKey?.trim());
}

function declaredMode(model: ModelDescriptor, mode: string) {
  const normalize = model.modality === 'image' ? canonicalizeImageMode :
    model.modality === 'video' ? canonicalizeVideoMode : canonicalizeAudioRequest;
  const modes = model.supportedModes?.length ? model.supportedModes : model.categories;
  if (modes.some(value => normalize(value) === mode)) return true;
  if (model.supportedModes?.length) return false;
  if (mode === 'image-to-image') return model.supportsReferenceImages === true ||
    model.categories.some(value => value.toLowerCase() === 'image-edit');
  if (mode === 'first-last-frame') return model.supportsFirstLastFrame === true;
  return mode === 'video-extend' && model.capabilities?.supportsOmniReferenceExtend === true &&
    model.categories.some(value => canonicalizeVideoMode(value) === 'video-to-video');
}

function imageLimit(model: ModelDescriptor, provider: ProviderConfig, mode: string) {
  if (mode === 'upscale') return 1;
  if (model.modality === 'image' && provider.kind === 'openai-compatible' && isArkProvider(provider.id, provider.baseUrl ?? '')) {
    return arkImageFeatures(model.id, model)?.capabilities.maxInputImages;
  }
  return model.capabilities?.maxInputImages;
}

function matchesRequest(model: ModelDescriptor, provider: ProviderConfig, request: AlternativeRequest) {
  const { modality, data, lockedImages, videos = 0, audio = 0 } = request;
  // A mask is bound to the exact provider, endpoint, model and edit protocol.
  if (modality === 'image' && data.imageMask) return false;
  const images = modality === 'image' && lockedImages
    ? (request.directImages ?? request.images ?? 0) + (acceptsConsistencyImages(model, provider) ? lockedImages : 0)
    : request.images ?? 0;
  const mode = requestedMode(request, images);
  if (!mode || !declaredMode(model, mode) || data.mode?.trim().toLowerCase() === 'inpaint') return false;
  if (mode === 'image-to-image' && images && !declaredMode(model, 'text-to-image') &&
      !(request.directImages ?? 0) && canonicalizeImageMode(data.mode) !== 'image-to-image') return false;
  if (model.providerKind === 'opendesign-account' &&
      !openDesignModelSupportsRequest(model, modality, { mode, audioTrackKind: data.audioTrackKind })) return false;
  if (model.providerKind === 'openai-compatible' &&
      (!model.compatible || model.compatible.protocol === 'unsupported' || !model.supportedModes?.length)) return false;
  if (modality === 'audio') {
    if (images || videos || audio) return false;
    const text = (mode === 'text-to-speech' && data.dialogueText?.trim()) || data.prompt?.trim() || '';
    if (model.capabilities?.maxTextLength && Array.from(text).length > model.capabilities.maxTextLength) return false;
    const duration = data.durationSec;
    const durations = model.capabilities?.durations;
    if ((mode === 'text-to-sfx' || mode === 'text-to-music') && duration !== undefined &&
        durations?.length && !durations.includes(duration)) return false;
    const protocol = model.compatible?.protocol;
    if (protocol === 'elevenlabs-sfx' || protocol === 'elevenlabs-music') {
      const music = protocol === 'elevenlabs-music';
      if (data.voiceId?.trim() || data.speakerVoice?.trim() ||
          (data.audioTrackKind && data.audioTrackKind !== (music ? 'bgm' : 'sfx'))) return false;
      if (duration !== undefined && !(duration >= (music ? 3 : 0.5) && duration <= (music ? 600 : 30))) return false;
    }
    if (mode !== 'text-to-speech') return true;
    const binding = { model: model.id, providerId: model.providerId };
    const patch = speechVoicePatch(data, binding, model);
    const voice = speechVoiceState(model, { ...data, ...binding, ...patch });
    return !voice.blocked && !voice.pendingVerification;
  }
  if (modality !== 'image' && modality !== 'video') return false;
  const reference = modality === 'video' && referenceProtocol(model.compatible?.protocol);
  if (modality === 'video' && data.referenceLinks?.length && !reference) return false;
  if (reference && (mode !== 'reference-to-video' || unsupportedReferenceOptions(data) ||
      unsupportedRunwayRatio(model, data.aspectRatio) || referenceIssue(model, images, {
        videos: Array(videos), audio: Array(audio), links: data.referenceLinks ?? [],
      }))) return false;
  if (atlasUpscaler(model)) {
    return mode === 'upscale' && !audio && (modality === 'image' ? images === 1 && !videos : videos === 1 && !images) &&
      validUpscaleSpec(model, data.resolution, data.outscale);
  }
  const limit = imageLimit(model, provider, mode);
  if (images > (limit ?? (mode === 'first-last-frame' ? 2 : 1))) return false;
  if (videos > (model.capabilities?.maxInputVideos ?? 1)) return false;
  const declared = model.compatible?.declared;
  if (images > (declared?.maxInputImages ?? Infinity) || videos > (declared?.maxInputVideos ?? Infinity)) return false;
  const upscale = modality === 'video' && videoUpscaleProtocol(model.id);
  if (upscale) {
    if (model.compatible?.protocol !== upscale || mode !== 'upscale' || audio || images ||
        !validUpscaleSpec(model, data.resolution, data.outscale)) return false;
    return upscale === 'openrouter-video-upscale' ? !videos && Boolean(videoSourceUrl(data.videoUpscaleUrl)) : videos === 1;
  }
  if (mode === 'upscale' && data.outscale !== undefined && !model.capabilities?.outscales?.includes(data.outscale)) return false;
  if (modality === 'image') {
    if (audio || videos || (mode !== 'text-to-image' && !images)) return false;
    if (mode === 'image-to-image' && (model.supportsReferenceImages === false || model.capabilities?.supportsImageEdits === false)) return false;
    if (provider.kind === 'openai-compatible' && !isArkProvider(provider.id, provider.baseUrl ?? '') &&
        (data.resolution || (data.aspectRatio && data.aspectRatio !== 'auto')) &&
        !model.capabilities?.strictImageSize) return false;
    if (provider.kind === 'openai-compatible' &&
        compatibleImageSpec(provider.id, provider.baseUrl ?? '', model, data, images).error) return false;
  } else {
    const protocol = model.compatible?.protocol;
    if ((protocol === 'openai-videos' || protocol === 'runway-video') && (data.seed !== undefined || data.negativePrompt)) return false;
    if (protocol === 'runway-video' && (unsupportedRunwayRatio(model, data.aspectRatio) || (data.prompt?.length ?? 0) > 1000)) return false;
    if (protocol === 'agnes-video' && (data.negativePrompt || (data.seed !== undefined && !Number.isSafeInteger(data.seed)))) return false;
    if (data.generateAudio && !model.supportsAudioOutput) return false;
    if (data.generateAudio === false && model.compatible?.audioControl === 'always-on') return false;
    if (data.durationSec && !getAllowedDurations(model).includes(data.durationSec)) return false;
    if (mode === 'lipsync') return provider.kind === 'atlascloud' && videos === 1 && audio === 1 && !images;
    if (mode === 'first-last-frame' && model.supportsFirstLastFrame === false) return false;
    if (mode === 'reference-to-video' && images && model.supportsReferenceImages === false) return false;
    if (mode === 'image-to-video' && model.capabilities?.supportsFirstFrame === false) return false;
    if (!reference && (audio || videos !== Number(['video-extend', 'video-to-video', 'upscale'].includes(mode)))) return false;
    if (mode === 'first-last-frame' && !(request.firstFrame && request.lastFrame && images === 2)) return false;
    if (mode === 'image-to-video' && (!request.firstFrame || images !== 1)) return false;
    if (mode === 'reference-to-video' && !reference && !images) return false;
    if (images && !['first-last-frame', 'image-to-video', 'reference-to-video'].includes(mode)) return false;
  }
  return (!data.aspectRatio || data.aspectRatio === 'auto' || getAllowedAspectRatios(modality, model, mode).includes(data.aspectRatio)) &&
    (!data.resolution || Boolean(findResolutionMatch(getAllowedResolutions(modality, model, data.aspectRatio, mode), data.resolution)));
}

/** Only consider the snapshot supplied by the caller. Never probe a route or change the node. */
export function findModelAlternatives(request: AlternativeRequest, catalog: AlternativeCatalog): ModelAlternative[] {
  const { data, modality } = request;
  const choices = new Map<string, ModelAlternative>();
  for (const model of catalog.models) {
    if (model.modality !== modality || !isModelAvailable(model) ||
        (model.id === data.model && model.providerId === data.providerId)) continue;
    const provider = catalog.providers.find(p => p.id === model.providerId && p.kind === model.providerKind);
    if (!provider || !providerReady(provider, model, catalog) || !matchesRequest(model, provider, request)) continue;
    choices.set(JSON.stringify([provider.id, model.id]), {
      id: model.id, providerId: provider.id, providerName: provider.name || provider.id, displayName: model.displayName || model.id,
      billing: provider.kind === 'opendesign-account' ? 'account' : 'provider',
      ...(modality === 'image' && (request.directImages ?? 0) > 0 && requestedMode(request) === 'image-to-image' &&
        canonicalizeImageMode(data.mode) !== 'image-to-image' && !declaredMode(model, 'text-to-image')
        ? { editModeRequired: true } : {}),
    });
  }
  const recent = data.takeHistory?.findLast(take => take.providerId === data.providerId &&
    choices.has(JSON.stringify([take.providerId, take.modelId])));
  const rank = (item: ModelAlternative) => item.providerId === data.providerId
    ? Number(item.id !== recent?.modelId) : 2 + Number(item.id !== catalog.preferredModelId);
  return [...choices.values()].sort((a, b) => rank(a) - rank(b)).slice(0, 3);
}

export function compatibleModelAdvice(
  model: ModelDescriptor | undefined, provider: ProviderConfig, request: AlternativeRequest, catalog: AlternativeCatalog,
  catalogError = false,
): ModelAdvice | undefined {
  const failure = compatibleFailure({ ...request, model, provider, warnings: catalog.warnings ?? [], catalogError });
  if (!failure) return;
  if (!model || !provider.baseUrl?.trim() || !['editing_unsupported', 'missing_endpoint', 'image_limit',
      'unsupported_scale', 'unsupported_spec'].includes(failure.code) || catalog.incomplete ||
      (request.modality === 'image' && request.images === undefined)) return { failure };
  // A retained row can explain the failure, but cannot establish a safe switch.
  if (!providerReady(provider, model, catalog) || (catalogError && model.compatible?.source !== 'manual')) return { failure };
  const data = { ...request.data, model: model.id, providerId: provider.id };
  const alternatives = findModelAlternatives({ ...request, data }, catalog);
  return alternatives.length ? { failure, alternatives } : { failure };
}

/** Keep user inputs intact. A direct source permits making an implicit edit explicit. */
export function alternativeModelPatch(target: ModelAlternative, data: CanvasNodeData): Partial<CanvasNodeData> {
  return {
    model: target.id, providerId: target.providerId,
    ...(target.editModeRequired ? { mode: 'image-to-image' } : {}),
    // updateNode otherwise resets the video upscale resolution on a model change.
    ...(data.resolution === undefined ? {} : { resolution: data.resolution }),
    ...(data.outscale === undefined ? {} : { outscale: data.outscale }),
  };
}
