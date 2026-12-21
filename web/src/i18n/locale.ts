import { FORK_DEFAULT_LOCALE, FORK_LOCALE_SHORT_LABELS, FORK_SELECTABLE_LOCALES, normalizeForkLocale } from '../../../shared/fork-defaults.ts';
export { FORK_DEFAULT_LOCALE, FORK_LOCALE_SHORT_LABELS, FORK_SELECTABLE_LOCALES, normalizeForkLocale };

export const locales = ['zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'vi-VN'] as const;
export type Locale = typeof locales[number];
export type LanguagePreference = Locale | 'system';

export function matchLanguage(tag?: string | null): Locale | undefined {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return locales.find(locale => locale.split('-')[0] === base);
}

/** "System" no longer follows the OS or browser language: this fork always resolves it to the default. */
export function systemLocale(): Locale {
  return FORK_DEFAULT_LOCALE;
}

/** Locale shown for a saved preference; hidden locales (zh, ja, ko) and "system" resolve to the fork default. */
export function resolveLanguagePreference(preference: LanguagePreference | string | null | undefined): Locale {
  return normalizeForkLocale(preference);
}

export const languageNames: Record<Locale, string> = {
  'zh-CN': '简体中文',
  'en-US': 'English',
  'ja-JP': '日本語',
  'ko-KR': '한국어',
  'vi-VN': 'Tiếng Việt',
};

export const systemLanguageLabel: Record<Locale, string> = {
  'zh-CN': '跟随系统',
  'en-US': 'System',
  'ja-JP': 'システム設定',
  'ko-KR': '시스템 설정',
  'vi-VN': 'Theo hệ thống',
};

/**
 * Module-level copy (constant tables) is translated once at load, so switching to or from Vietnamese
 * reloads the page (deferred) to rebuild it. Callers only use this after the preference is persisted.
 */
export function reloadForViSwitch(previous: string, next: string) {
  if ((previous === 'vi-VN') === (next === 'vi-VN') || typeof window === 'undefined') return;
  window.setTimeout(() => {
    // A `?lang=` override outranks the saved preference, so drop it before reloading.
    const url = new URL(window.location.href);
    url.searchParams.delete('lang');
    window.location.replace(url);
  }, 0);
}
