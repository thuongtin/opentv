import type { UiLocale } from './ui-preferences.ts';

/**
 * Locale used when the language preference is "system" and the browser does not
 * report zh, ja, ko or vi. This fork targets Vietnamese users; upstream used en-US.
 */
export const FORK_DEFAULT_LOCALE = 'vi-VN' satisfies Exclude<UiLocale, 'system'>;

/** Default names the server writes into project files; upstream used Chinese literals. */
export const forkDefaultNames = {
  project: 'Dự án chưa đặt tên',
  canvas: (index: number) => `Canvas ${index}`,
  copySuffix: ' (bản sao)',
  nodeLabels: {
    text: 'Node văn bản',
    script: 'Node kịch bản',
    image: 'Node ảnh',
    video: 'Node video',
    director: 'Bàn đạo diễn',
    editor: 'Trình dựng',
    audio: 'Node âm thanh',
    stage3d: 'Phim trường 3D ảo',
  },
} as const;
