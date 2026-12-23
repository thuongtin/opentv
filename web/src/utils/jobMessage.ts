import { formatProgress, progressKey } from '../i18n/job-progress.ts';
import type { Locale } from '../i18n/locale.ts';
import copy from '../i18n/job-message-copy.json' with { type: 'json' };
import { containsHan } from './serverErrorCopy.ts';

type Row = { re: string; en: string; vi: string };
const ROWS = (copy.rows as Row[]).map((row) => ({ ...row, rx: new RegExp(row.re) }));
const STATUSES = copy.statuses as unknown as Record<string, [string, string]>;
const MODALITY_PREFIX = new RegExp(copy.patterns.modality);
const MODALITY_KEY = copy.modalityKeys as Record<string, keyof typeof copy.templates>;
const ELAPSED_MS = new RegExp(copy.patterns.elapsedMs, 'g');
const ELAPSED_MIN = new RegExp(copy.patterns.elapsedMin, 'g');
const ELAPSED_SEC = new RegExp(copy.patterns.elapsedSec, 'g');
const COPY_INDEX: Record<string, number> = { 'vi-VN': 1 };

function pick(pair: readonly [string, string] | readonly string[], locale: string): string {
  return pair[COPY_INDEX[locale] ?? 0]!;
}

function fill(text: string, groups: readonly string[]): string {
  return text.replace(/\$(\d)/g, (_, n: string) => groups[Number(n)] ?? '');
}

function localizeElapsed(text: string, locale: string): string {
  const [ms, m, s] = [copy.elapsed.ms, copy.elapsed.m, copy.elapsed.s];
  return text
    .replace(ELAPSED_MS, (_, a: string, b: string) => pick(ms as [string, string], locale).replace('{m}', a).replace('{s}', b))
    .replace(ELAPSED_MIN, (_, a: string) => pick(m as [string, string], locale).replace('{m}', a))
    .replace(ELAPSED_SEC, (_, a: string) => pick(s as [string, string], locale).replace('{n}', a));
}

function localizeDetail(detail: string, locale: string): string {
  const via = /via (.+?) (?:gateway|server)/i.exec(detail);
  if (via) return `${pick(copy.viaPrefix, locale)} ${via[1]}`;
  const status = STATUSES[detail.trim().toLowerCase().replace(/[\s-]+/g, '_')];
  if (status) return pick(status, locale);
  return pick(STATUSES.processing!, locale);
}

/**
 * Display form of a server-written job progress line. The server keeps free text
 * (Han and English); only the UI language decides what the user reads.
 */
export function localizeJobMessage(raw: string | undefined, locale: string): string | undefined {
  if (!raw || locale === 'zh-CN') return raw;
  const text = raw.trim();
  const modality = MODALITY_PREFIX.exec(text);
  if (modality) {
    const [tpl, status, secs] = [copy.templates[MODALITY_KEY[modality[1]!]!], modality[2]!, modality[3]!];
    const elapsed = localizeElapsed(copy.patterns.secondsInput.replace('{n}', secs), locale);
    return fill(pick(tpl as [string, string], locale), ['', localizeDetail(status, locale), elapsed]);
  }
  for (const row of ROWS) {
    const m = row.rx.exec(text);
    if (!m) continue;
    const groups = m.map((g) => (g ? localizeElapsed(g, locale) : ''));
    return fill(pick([row.en, row.vi], locale), groups).replace(/\s+/g, ' ').trim();
  }
  if (!containsHan(text) && !COPY_INDEX[locale]) return raw;
  const status = STATUSES[text.toLowerCase().replace(/[\s-]+/g, '_')];
  if (status) return pick(status, locale).replace(/^./, (c) => c.toUpperCase());
  return pick(copy.generic as [string, string], locale);
}

/** Coded `progress.*` lines use the shared table. Other server text goes through the fork's line rules. */
export function displayJobProgress(raw: string, locale: Locale): string {
  return progressKey(raw) ? formatProgress(raw, locale) : localizeJobMessage(raw, locale) ?? raw;
}
