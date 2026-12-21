import { FORK_DEFAULT_LOCALE } from '../../../shared/fork-defaults.ts';
export { FORK_DEFAULT_LOCALE };

export const locales = ['zh-CN', 'en-US', 'ja-JP', 'ko-KR', 'vi-VN'] as const;
export type Locale = typeof locales[number];
export type LanguagePreference = Locale | 'system';

export function matchLanguage(tag?: string | null): Locale | undefined {
  const base = tag?.trim().toLowerCase().split(/[-_]/)[0];
  return locales.find(locale => locale.split('-')[0] === base);
}

export function systemLocale(): Locale {
  if (typeof navigator === 'undefined') return FORK_DEFAULT_LOCALE;
  for (const tag of [...(navigator.languages ?? []), navigator.language]) {
    const locale = matchLanguage(tag);
    // English system settings fall through to the fork default; pick English explicitly in Settings.
    if (locale && locale !== 'en-US') return locale;
  }
  return FORK_DEFAULT_LOCALE;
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
