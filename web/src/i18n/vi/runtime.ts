import { registerNodeValidationTranslator, registerUiTranslator } from '../../../../shared/node-validation-locale.ts';
import { viCatalog } from './catalog.ts';

registerNodeValidationTranslator((english) => viCatalog[english]);
registerUiTranslator((english) => (isVietnamese() ? viCatalog[english] : undefined));

let readLocale: () => string = () => '';

/** Registered by the app store so inline translations can see the active locale. */
export function registerLocaleReader(reader: () => string): void {
  readLocale = reader;
}

/** Active UI locale as registered by the app store (empty before registration). */
export function currentLocale(): string {
  return readLocale();
}

export function isVietnamese(): boolean {
  return readLocale() === 'vi-VN';
}

/** Substitute `{0}`, `{1}`... placeholders in a catalog entry. */
export function fillPlaceholders(text: string, args: readonly unknown[]): string {
  return text.replace(/\{(\d+)\}/g, (match, index) => (Number(index) < args.length ? String(args[Number(index)]) : match));
}

/** Inline string: returns the Vietnamese catalog entry when the UI is Vietnamese, else `fallback`. */
export function tv(key: string): string {
  if (!isVietnamese()) return key;
  return viCatalog[key] ?? key;
}

const txCache = new WeakMap<object, unknown>();

/** Render-time lookup for table values (`isZh ? row.zh : row.en`): strings, arrays and plain objects of strings. */
export function tx<T>(value: T): T {
  if (!isVietnamese()) return value;
  if (typeof value === 'string') return (viCatalog[value] ?? value) as T;
  if (Array.isArray(value) || isPlainObject(value)) {
    const cached = txCache.get(value);
    if (cached !== undefined) return cached as T;
    const mapped = mapLeaves(value, false) as T;
    txCache.set(value, mapped);
    return mapped;
  }
  return value;
}

/** Inline template: `key` uses `{n}` placeholders, `render` rebuilds the original text. */
export function tvf<A extends unknown[]>(key: string, args: A, render: (...args: A) => string): string {
  if (!isVietnamese()) return render(...args);
  const entry = viCatalog[key];
  return entry === undefined ? render(...args) : fillPlaceholders(entry, args);
}

/** Dictionary tree: maps every string leaf of `source` through the catalog, keeps functions and others. */
export function viTree<T>(source: T, overrides?: unknown): T {
  const mapped = mapLeaves(source);
  return (overrides ? mergeDeep(mapped, overrides) : mapped) as T;
}

const viCopyCache = new WeakMap<object, unknown>();

/** Pick copy for a locale from a zh/en pair; Vietnamese is derived lazily from the English copy. */
export function pickCopy<Z extends object, E extends object>(locale: string | boolean, zh: Z, en: E, englishDefault = true): Z | E {
  if (locale === true || locale === 'zh-CN') return zh;
  if (locale === 'vi-VN' || (locale === false && isVietnamese())) {
    let mapped = viCopyCache.get(en) as E | undefined;
    if (!mapped) {
      mapped = viTree(en);
      viCopyCache.set(en, mapped);
    }
    return mapped;
  }
  return englishDefault || locale === 'en-US' ? en : zh;
}

/** Source strings that `viTree` could not find in the catalog (read by the coverage script/test). */
export const unmappedLeaves = new Set<string>();

function mapLeaves(node: unknown, track = true): unknown {
  if (typeof node === 'string') {
    const hit = viCatalog[node];
    if (track && hit === undefined && /[A-Za-z]/.test(node)) unmappedLeaves.add(node);
    return hit ?? node;
  }
  if (typeof node === 'function') return wrapTemplateFunction(node as (...args: unknown[]) => unknown, track);
  if (Array.isArray(node)) return node.map((item) => mapLeaves(item, track));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([key, value]) => [key, mapLeaves(value, track)]));
  }
  return node;
}

/**
 * Function leaves build text from arguments. Call once with `{0}`, `{1}`... sentinels to get the
 * template, look it up in the catalog, and fill the real arguments in. Falls back to the original.
 */
function wrapTemplateFunction(fn: (...args: unknown[]) => unknown, track: boolean) {
  // Keep the declared arity so key checks (and callers that read `length`) see the same signature.
  return Object.defineProperty((...args: unknown[]) => {
    let template: unknown;
    try {
      template = fn(...args.map((_, index) => `{${index}}`));
    } catch (error) {
      void error; // A function that cannot take sentinel arguments keeps its original text.
      return fn(...args);
    }
    if (typeof template !== 'string') return fn(...args);
    const hit = viCatalog[template];
    if (hit !== undefined) return fillPlaceholders(hit, args);
    if (track && /[A-Za-z]/.test(template)) unmappedLeaves.add(template);
    return fn(...args);
  }, 'length', { value: fn.length });
}

function mergeDeep(base: unknown, extra: unknown): unknown {
  if (!isPlain(base) || !isPlain(extra)) return extra;
  const out: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(extra)) out[key] = key in out ? mergeDeep(out[key], value) : value;
  return out;
}

function isPlainObject(value: unknown): value is object {
  if (!value || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return (proto === Object.prototype || proto === null) && !('$$typeof' in value);
}

function isPlain(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
