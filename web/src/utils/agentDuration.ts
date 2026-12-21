import { currentLocale } from '../i18n/vi/runtime.ts';

const UNIT_BY_LOCALE: Record<string, { s: string; m: string; lt1: string; sep: string; dot: string }> = {
  'vi-VN': { s: ' giây', m: ' phút', lt1: '<1 giây', sep: ' ', dot: ',' },
};
const DEFAULT_UNITS = { s: 's', m: 'm', lt1: '<1s', sep: ' ', dot: '.' };

function unitsFor(locale: string) {
  return UNIT_BY_LOCALE[locale] ?? DEFAULT_UNITS;
}

/** Compact step duration: "<1s", "3.2s", "42s", "3m 5s"; Vietnamese spells the units out. */
export function formatStepDuration(ms?: number, locale: string = currentLocale()): string {
  if (ms === undefined || !Number.isFinite(ms) || ms < 0) return '';
  const u = unitsFor(locale);
  if (ms < 1000) return u.lt1;
  if (ms < 10_000) return `${(ms / 1000).toFixed(1).replace('.', u.dot)}${u.s}`;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec}${u.s}`;
  return `${Math.floor(sec / 60)}${u.m}${u.sep}${sec % 60}${u.s}`;
}

/** Live "working for" counter; never shorter than one second. */
export function formatWorkingElapsed(ms: number, locale: string = currentLocale()): string {
  const u = unitsFor(locale);
  if (!Number.isFinite(ms) || ms < 0) return `1${u.s}`;
  const total = Math.max(1, Math.floor(ms / 1000));
  if (total < 60) return `${total}${u.s}`;
  return `${Math.floor(total / 60)}${u.m}${u.sep}${total % 60}${u.s}`;
}
