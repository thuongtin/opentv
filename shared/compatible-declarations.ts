import { referenceProtocol } from './video-references.ts';
import type { ModelDescriptor } from './types.ts';

// This comparison only scopes model overrides. Credentials stay bound to the full URL.
export function sameCompatibleGateway(previous = '', next = ''): boolean {
  const a = URL.parse(previous);
  const b = URL.parse(next);
  return !!a && !!b && ['https:', 'http:'].includes(a.protocol) &&
    a.protocol === b.protocol && a.hostname === b.hostname &&
    !a.username && !a.password && !b.username && !b.password && a.search === b.search && a.hash === b.hash;
}

export function runwayFrameCapabilities() {
  return {
    maxInputImages: 2, aspectRatios: ['16:9', '9:16'], resolutions: ['720p', '1080p'],
    durations: [4, 6, 8], defaultDuration: 4, defaultResolution: '720p',
  };
}

export function unsupportedRunwayRatio(model?: ModelDescriptor, ratio?: string) {
  const protocol = model?.compatible?.protocol;
  return (protocol === 'runway-video' || referenceProtocol(protocol)) && ratio !== undefined &&
    !model?.capabilities?.aspectRatios?.includes(ratio);
}
