import type { TestContext } from 'node:test';

import names from '../../server/projects/default-names.json' with { type: 'json' };
import shots from '../../shared/shot-names.json' with { type: 'json' };

export const creationCases = ([
  // Fork: only an explicit English preference stays English. System, unset and saved
  // Chinese preferences resolve to vi-VN and the OS language is ignored.
  ['system-zh', 'system', 'zh-Hans-CN', 'vi-VN'],
  ['system-en', 'system', 'en-GB', 'vi-VN'],
  ['manual-zh', 'zh-CN', 'en-US', 'vi-VN'],
  ['manual-en', 'en-US', 'zh-CN', 'en-US'],
  ['unset', undefined, 'ko-KR', 'vi-VN'],
] as const).map(([id, preference, system, locale]) => ({
  id, preference, system, locale, ...names[locale], ...shots[locale],
}));

export function mockSystemLanguage(t: TestContext, locale: string) {
  const original = Intl.DateTimeFormat.prototype.resolvedOptions;
  t.mock.method(Intl.DateTimeFormat.prototype, 'resolvedOptions', function(this: Intl.DateTimeFormat) {
    return { ...original.call(this), locale };
  });
}
