import serverErrorCopy from '../i18n/server-error-copy.json' with { type: 'json' };

interface ServerErrorRow {
  match: string;
  en: string;
  vi: string;
  regex?: boolean;
}

const HAN_RUN = /[\u3000-\u303f\u3400-\u9fff\uff00-\uffef]+/g;
const rows = serverErrorCopy as ServerErrorRow[];
const compiled = new Map<string, RegExp>();

/** Han text with no kana or hangul; Japanese and Korean copy that mixes kanji or hanja is already localized. */
export function containsHan(text: string): boolean {
  return /[\u3400-\u9fff]/.test(text) && !/[\u3040-\u30ff\uac00-\ud7af]/.test(text);
}

function rowRegex(row: ServerErrorRow): RegExp {
  let rx = compiled.get(row.match);
  if (!rx) {
    rx = new RegExp(row.match);
    compiled.set(row.match, rx);
  }
  return rx;
}

/**
 * Server errors are written in Chinese, English or both ("English. 中文"). For a non-Chinese UI this
 * returns the English or Vietnamese copy of a known message, else the English half of a bilingual one.
 * Returns undefined when nothing readable remains so the caller can show a generic message.
 */
const FIELD_BY_LOCALE: Record<string, 'en' | 'vi'> = { 'vi-VN': 'vi' };

export function localizeServerErrorMessage(
  raw: string,
  locale: string,
  translateEnglish?: (english: string) => string | undefined,
): string | undefined {
  const field = FIELD_BY_LOCALE[locale] ?? 'en';
  for (const row of rows) {
    if (row.regex) {
      const match = rowRegex(row).exec(raw);
      if (match) return row[field].replace(/\$(\d)/g, (_, index) => match[Number(index)] ?? '');
    } else if (raw.includes(row.match)) {
      return row[field];
    }
  }
  const latin = raw.replace(HAN_RUN, ' ').replace(/\s+\/\s*$/, '').replace(/\s{2,}/g, ' ').replace(/^[\s/:：]+|[\s/]+$/g, '');
  if ((latin.match(/[A-Za-z]{3,}/g) ?? []).length >= 3) {
    return locale === 'vi-VN' ? translateEnglish?.(latin) ?? latin : latin;
  }
  return undefined;
}
