import { getTranslations, type TranslationDict } from '../i18n';
import { registerLocaleReader } from '../i18n/vi/runtime';
import { useAppStore } from './useAppStore';

export { tv } from '../i18n/vi/runtime';
registerLocaleReader(() => useAppStore.getState().locale);

export function useI18n(): TranslationDict {
  const locale = useAppStore((s) => s.locale);
  return getTranslations(locale);
}
