import type { QuoteStore } from '../../market/quote-store.ts';

export type SortKey = 'symbol' | 'ltp' | 'changePct';
export interface Sort {
  key: SortKey;
  direction: 'asc' | 'desc';
}

/** Click cycle: ascending -> descending -> back to the order in which stocks were selected. */
export function nextSort(current: Sort | null, key: SortKey): Sort | null {
  if (current?.key !== key) return { key, direction: 'asc' };
  return current.direction === 'asc' ? { key, direction: 'desc' } : null;
}

export function sortSymbols(symbols: readonly string[], sort: Sort | null, quotes: Pick<QuoteStore, 'get'>): readonly string[] {
  if (!sort) return symbols;
  const sign = sort.direction === 'asc' ? 1 : -1;
  const { key } = sort;
  if (key === 'symbol') return [...symbols].sort((a, b) => sign * a.localeCompare(b));
  return [...symbols].sort((a, b) => {
    const [x, y] = [quotes.get(a, key), quotes.get(b, key)];
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1; // no quote yet: last
    return sign * (x - y) || a.localeCompare(b);
  });
}
