import { getTranslations, type TranslationDict } from '../i18n';
import { registerLocaleReader } from '../i18n/vi/runtime';
import { setInteractiveCopyLocale } from '../../../shared/interactive-copy-locale.ts';
import { useAppStore } from './useAppStore';

export { tv } from '../i18n/vi/runtime';
registerLocaleReader(() => useAppStore.getState().locale);
// The shared interactive engine and validator labels follow the UI locale.
setInteractiveCopyLocale(useAppStore.getState().locale);
useAppStore.subscribe((state, previous) => {
  if (state.locale !== previous.locale) setInteractiveCopyLocale(state.locale);
});

export function useI18n(): TranslationDict {
  const locale = useAppStore((s) => s.locale);
  return getTranslations(locale);
}
