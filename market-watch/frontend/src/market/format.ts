const twoDecimals = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const formatPrice = (value: number): string => `₹ ${twoDecimals.format(value)}`;

export const formatSigned = (value: number): string => `${value > 0 ? '+' : value < 0 ? '-' : ''}${twoDecimals.format(Math.abs(value))}`;

export const formatPercent = (value: number): string => `${formatSigned(value)}%`;

/** 12_500_000 -> "12.5M", as in the reference design. */
export const formatVolume = (value: number): string => {
  if (value >= 1e9) return `${(value / 1e9).toFixed(1)}B`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)}M`;
  if (value >= 1e3) return `${(value / 1e3).toFixed(1)}K`;
  return String(value);
};

/** Indian convention for money traded: 17_820_000_000 -> "₹ 1,782.00 Cr". */
export const formatCrore = (value: number): string => `₹ ${twoDecimals.format(value / 1e7)} Cr`;
