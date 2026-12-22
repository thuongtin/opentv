import videoErrorCopy from './video-error-copy.json' with { type: 'json' };
import { uiEnglish } from './node-validation-locale.ts';

export { isOpenDesignVideoDownloadError } from './video-download-phase.ts';

const VIDEO_DOWNLOAD_AUTH_RE = /\bHTTP\s*401\b|session[_\s]*expired|auth[_\s]*expired/i;

export function isOpenDesignVideoDownloadAuthExpiredMessage(value: string): boolean {
  return VIDEO_DOWNLOAD_AUTH_RE.test(value);
}

const localeForBoolean = { false: 'en-US', true: 'zh-CN' } as const;

function pickMessage(messages: Record<string, string>, locale: string | boolean): string {
  if (typeof locale === 'boolean') {
    // Boolean callers only know zh vs "everything else"; the web runtime localizes the English text.
    return locale ? messages[localeForBoolean.true] : uiEnglish(messages[localeForBoolean.false]);
  }
  return messages[locale] ?? messages['en-US'];
}

export function videoDownloadFailureMessage(locale: string | boolean): string {
  return pickMessage(videoErrorCopy.videoDownloadFailed, locale);
}

export function videoDownloadAdaptRecoveryMessage(locale: string | boolean): string {
  return pickMessage(videoErrorCopy.videoDownloadAdaptRecovery, locale);
}

export function videoDownloadAuthExpiredMessage(locale: string | boolean): string {
  return pickMessage(videoErrorCopy.videoDownloadAuthExpired, locale);
}
