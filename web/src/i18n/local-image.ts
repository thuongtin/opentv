import errors from '../../../shared/local-image-errors.json' with { type: 'json' };
import type { Locale } from './locale.ts';

// Saved jobs and canvas nodes retain only the server message.
export function localImageMessage(message: string | undefined, locale: Locale) {
  if (!message) return;
  for (const copy of Object.values(errors)) {
    if (Object.values(copy).includes(message)) return copy[locale];
    const hint = copy['en-US'];
    if (message.endsWith(' · ' + hint)) return message.slice(0, -hint.length) + copy[locale];
  }
}
