import { expect, it } from 'vitest';
import { formatCrore, formatPercent, formatPrice, formatVolume } from './format.ts';

it('formats values as in the reference design', () => {
  expect(formatPrice(1425.6)).toBe('₹ 1,425.60');
  expect(formatPrice(145000)).toBe('₹ 1,45,000.00');
  expect(formatPercent(2.35)).toBe('+2.35%');
  expect(formatPercent(-0.72)).toBe('-0.72%');
  expect(formatPercent(0)).toBe('0.00%');
  expect(formatVolume(12_500_000)).toBe('12.5M');
  expect(formatVolume(950)).toBe('950');
  expect(formatCrore(17_820_000_000)).toBe('₹ 1,782.00 Cr');
});
