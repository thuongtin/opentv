import { getTranslations, type TranslationDict } from '../i18n';
import { registerLocaleReader } from '../i18n/vi/runtime';
import { registerInteractiveCopyLocaleReader } from '../../../shared/interactive-copy-locale.ts';
import { useAppStore } from './useAppStore';

export { tv } from '../i18n/vi/runtime';
registerLocaleReader(() => useAppStore.getState().locale);
// The shared interactive engine and validator labels follow the UI locale.
registerInteractiveCopyLocaleReader(() => useAppStore.getState().locale);

export function useI18n(): TranslationDict {
  const locale = useAppStore((s) => s.locale);
  return getTranslations(locale);
}
