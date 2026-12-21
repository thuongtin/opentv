import type { UiLocale } from './ui-preferences.ts';

/**
 * Locale used for fresh installs, missing or unknown preferences and "system".
 * This fork targets Vietnamese users; upstream used en-US and followed the OS language.
 */
export const FORK_DEFAULT_LOCALE = 'vi-VN' satisfies Exclude<UiLocale, 'system'>;

/**
 * Locales offered in the language picker. Other locales stay in the code to keep
 * upstream syncs conflict-free but are hidden, and saved choices for them migrate
 * to the fork default.
 */
export const FORK_SELECTABLE_LOCALES = ['vi-VN', 'en-US'] as const satisfies readonly Exclude<UiLocale, 'system'>[];
export type ForkSelectableLocale = typeof FORK_SELECTABLE_LOCALES[number];

/** Short picker labels: VI | EN. */
export const FORK_LOCALE_SHORT_LABELS: Record<ForkSelectableLocale, string> = { 'vi-VN': 'VI', 'en-US': 'EN' };

/**
 * Maps any saved or reported language value to a selectable locale. English stays English;
 * zh, ja, ko, "system", missing and unknown values become the fork default. The OS or
 * browser language is deliberately ignored.
 */
export function normalizeForkLocale(raw: unknown): ForkSelectableLocale {
  if (typeof raw !== 'string') return FORK_DEFAULT_LOCALE;
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return base === 'en' ? 'en-US' : FORK_DEFAULT_LOCALE;
}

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
