const GENERATION_MODE_LABELS: Record<string, { zh: string; en: string }> = {
  'text-to-video': { zh: '文生视频', en: 'Text to Video' },
  'image-to-video': { zh: '首帧生视频', en: 'First Frame' },
  'first-last-frame': { zh: '首尾帧', en: 'First & Last' },
  'reference-to-video': { zh: '全能参考', en: 'Reference' },
  'video-to-video': { zh: '视频编辑', en: 'Video Edit' },
  'video-extend': { zh: '视频续写', en: 'Extend' },
  lipsync: { zh: '唇形同步', en: 'Lip-Sync' },
  upscale: { zh: '高清放大', en: 'Upscale' },
  'text-to-image': { zh: '文生图', en: 'Text to Image' },
  'image-to-image': { zh: '参考编辑', en: 'Image Edit' },
  'text-to-speech': { zh: '语音配音', en: 'Voiceover' },
  'text-to-sfx': { zh: '场景音效', en: 'SFX' },
  'text-to-music': { zh: '背景音乐', en: 'BGM' },
};

export function getGenerationModeLabel(modeId: string, isZh: boolean): string {
  const entry = GENERATION_MODE_LABELS[modeId];
  if (entry) return isZh ? entry.zh : entry.en;
  return modeId;
}

export function videoSwitchMessages(currentMode: string, targetMode: string, modelName: string,
  media: { imageCount: number; videoCount: number }, isZh: boolean) {
  const currentLabel = getGenerationModeLabel(currentMode, isZh);
  const targetLabel = getGenerationModeLabel(targetMode, isZh);
  const switchActionLabel = isZh ? `切为${targetLabel}` : `Use ${targetLabel}`;

  let incompatibilityNote: string;
  let toastMessage: string;

  if (targetMode === 'image-to-video' && media.imageCount === 1) {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，可将当前图片用作首帧`
      : `${currentLabel} unsupported; uses current image as first frame`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」，当前图片已作为首帧`
      : `Switched to ${modelName} (${targetLabel}); current image is now the first frame`;
  } else if (targetMode === 'image-to-video' && media.imageCount >= 2) {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，仅支持单张首帧`
      : `${currentLabel} unsupported; supports a single first frame`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」，首张图片已作为首帧`
      : `Switched to ${modelName} (${targetLabel}); first image assigned as first frame`;
  } else if (targetMode === 'first-last-frame' && media.imageCount >= 2) {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，可将当前图片用作首尾帧`
      : `${currentLabel} unsupported; uses current images as first & last frames`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」，已按顺序分配首尾帧`
      : `Switched to ${modelName} (${targetLabel}); images assigned in order`;
  } else if (targetMode === 'first-last-frame' && media.imageCount === 1) {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，当前图片作首帧（需补尾帧）`
      : `${currentLabel} unsupported; sets current image as first frame (add last frame)`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」，当前图片已作为首帧`
      : `Switched to ${modelName} (${targetLabel}); current image set as first frame`;
  } else if (targetMode === 'text-to-video' && (media.imageCount > 0 || media.videoCount > 0)) {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，切为文生视频后将不使用当前素材`
      : `${currentLabel} unsupported; Text to Video ignores current media`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」，当前素材不会参与生成`
      : `Switched to ${modelName} (${targetLabel}); connected media will not be used`;
  } else {
    incompatibilityNote = isZh
      ? `不支持${currentLabel}，需切换为${targetLabel}`
      : `${currentLabel} unsupported; requires ${targetLabel}`;
    toastMessage = isZh
      ? `已切换至 ${modelName} 并改为「${targetLabel}」`
      : `Switched to ${modelName} (${targetLabel})`;
  }

  return { incompatibilityNote, switchActionLabel, toastMessage };
}

export function autoModelMessage(normalizedMode: string, prevName: string, nextName: string, supported: boolean, isZh: boolean) {
  const modeLabel = getGenerationModeLabel(normalizedMode, isZh);

  if (supported) {
    return isZh
      ? `已切换到「${modeLabel}」并匹配可用模型 ${nextName}`
      : `Switched to ${modeLabel} with ${nextName}`;
  }
  return isZh
    ? `「${prevName}」不支持${modeLabel}，已自动切换至 ${nextName}`
    : `"${prevName}" does not support ${modeLabel}; switched to ${nextName}`;
}
