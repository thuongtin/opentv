import type { ModelDescriptor } from '../../shared/types.ts';

export function parseVideoTokenRates(tiers: unknown, resolutions?: string[]): Pick<ModelDescriptor, 'priceUnit' | 'videoTokenRatesUsd'> {
  const videoTokenRatesUsd: NonNullable<ModelDescriptor['videoTokenRatesUsd']> = {};
  if (!Array.isArray(tiers)) return {};
  for (const tier of tiers) {
    const match = typeof tier?.label === 'string' && /^(\d+[kp])\s*\/\s*(true|false)$/i.exec(tier.label.trim());
    if (!match || !Number.isFinite(tier.rate_usd) || tier.rate_usd <= 0) return {};
    const resolution = match[1].toLowerCase();
    if (resolutions?.length && !resolutions.some(value => value.toLowerCase() === resolution)) continue;
    const key = match[2].toLowerCase() === 'true' ? 'true' : 'false';
    const rates = videoTokenRatesUsd[resolution] ??= {};
    if (rates[key] !== undefined) return {};
    rates[key] = tier.rate_usd;
  }
  return Object.keys(videoTokenRatesUsd).length ? { priceUnit: '1m-tokens', videoTokenRatesUsd } : {};
}

export function withoutPrice(model: ModelDescriptor): ModelDescriptor {
  const { priceUsd: _price, priceUnit: _unit, priceUsdByResolution: _rates, videoTokenRatesUsd: _video, ...rest } = model;
  return { ...rest, priceLabel: 'TBD' };
}
