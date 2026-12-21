/** Vietnamese lookup hook for node validation messages (kept apart from node-validation.ts). */
type EnglishTranslator = (english: string, args?: readonly unknown[]) => string | undefined;
let translateEnglish: EnglishTranslator | undefined;

/** The web layer registers an English -> Vietnamese lookup; shared code stays free of UI imports. */
export function registerNodeValidationTranslator(translator: EnglishTranslator | undefined): void {
  translateEnglish = translator;
}

export function localizeEnglish(locale: string, english: string, args: readonly unknown[] = []): string {
  const fill = (text: string) => text.replace(/\{(\d+)\}/g, (match, index) => (Number(index) < args.length ? String(args[Number(index)]) : match));
  return fill(locale === 'vi-VN' ? translateEnglish?.(english, args) ?? english : english);
}

let translateUi: ((english: string) => string | undefined) | undefined;

/** The web layer registers a lookup that answers only while the UI is Vietnamese (server code never registers one). */
export function registerUiTranslator(translator: ((english: string) => string | undefined) | undefined): void {
  translateUi = translator;
}

/** English copy for the current UI: Vietnamese when the web UI is Vietnamese, the input otherwise. */
export function uiEnglish(english: string): string {
  return translateUi?.(english) ?? english;
}
