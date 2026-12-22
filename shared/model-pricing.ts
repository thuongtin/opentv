export interface ModelPricing {
  priceUsd?: number;
  videoTokenRatesUsd?: Record<string, Partial<Record<'true' | 'false', number>>>;
  priceUsdByResolution?: Record<string, number>;
  priceUnit?: 'image' | 'second' | '1m-tokens' | 'request' | '1k-chars' | 'character';
  priceLabel?: string;
}
