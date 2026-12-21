import units from '../i18n/price-units.json' with { type: 'json' };
import { currentLocale } from '../i18n/vi/runtime.ts';

const UNITS = units as Record<string, { en: string; vi: string }>;
const UNIT_PATTERN = new RegExp(`/([${Object.keys(UNITS).join('')}])(?![\\u3400-\\u9fff])`, 'g');
const UNIT_KEY: Record<string, 'en' | 'vi'> = { 'vi-VN': 'vi' };

/** Display form of a model `priceLabel`; the data keeps its Chinese unit so stored presets stay stable. */
export function displayPriceLabel<T extends string | undefined>(label: T, locale: string = currentLocale()): T {
  if (!label || !locale || locale === 'zh-CN') return label;
  const key = UNIT_KEY[locale] ?? 'en';
  return label.replace(UNIT_PATTERN, (match, unit: string) => {
    const mapped = UNITS[unit];
    return mapped ? `/${mapped[key]}` : match;
  }) as T;
}
