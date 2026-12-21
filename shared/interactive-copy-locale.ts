import interactiveCopy from './interactive-copy.json' with { type: 'json' };

type EngineCopy = typeof interactiveCopy.engine;
type StoryCopy = typeof interactiveCopy.story;
type ValidationCopy = typeof interactiveCopy.validation;

let activeLocale = 'zh-CN';
let localeReader: (() => string) | null = null;

/**
 * The base blocks of `interactive-copy.json` are Chinese (upstream). `engineLocales`, `storyLocales`
 * and `validationLocales` carry the other languages. ja/ko use the English block.
 */
function pickLocaleBlock<T>(base: T, blocks: Record<string, T>, locale: string = getInteractiveCopyLocale()): T {
  if (locale === 'zh-CN') return base;
  return blocks[locale] ?? blocks['en-US'] ?? base;
}

/** Story defaults for a given locale (server-written names do not follow the active UI locale). */
export function storyCopyFor(locale: string): StoryCopy {
  return pickLocaleBlock<StoryCopy>(interactiveCopy.story, interactiveCopy.storyLocales, locale);
}

export function setInteractiveCopyLocale(locale: string): void {
  activeLocale = locale;
}

/** The web app supplies the live UI locale; it is read on access so importing never touches the store. */
export function registerInteractiveCopyLocaleReader(reader: () => string): void {
  localeReader = reader;
}

export function getInteractiveCopyLocale(): string {
  return localeReader?.() ?? activeLocale;
}

function localeProxy<T extends object>(read: () => T): T {
  return new Proxy({} as T, {
    get: (_target, key) => (read() as Record<PropertyKey, unknown>)[key],
    has: (_target, key) => key in read(),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor: (_target, key) => {
      const descriptor = Reflect.getOwnPropertyDescriptor(read(), key);
      return descriptor ? { ...descriptor, configurable: true } : undefined;
    },
  });
}

/** Live view of the engine labels for the active locale. */
export const engineCopyView: EngineCopy = localeProxy(() =>
  pickLocaleBlock<EngineCopy>(interactiveCopy.engine, interactiveCopy.engineLocales));
export const storyCopyView: StoryCopy = localeProxy(() =>
  pickLocaleBlock<StoryCopy>(interactiveCopy.story, interactiveCopy.storyLocales));
export const validationCopyView: ValidationCopy = localeProxy(() =>
  pickLocaleBlock<ValidationCopy>(interactiveCopy.validation, interactiveCopy.validationLocales));
