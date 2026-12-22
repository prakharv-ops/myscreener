import { useEffect, useMemo, useReducer } from 'react';
import { useMarket } from '../../market/hooks.ts';
import { type Sort, sortSymbols } from './sort.ts';

/** Rows sorted by a live value are re-ranked at most this often, so they don't jump around while being read. */
const RESORT_INTERVAL_MS = 1_000;

export function useRowOrder(symbols: readonly string[], sort: Sort | null): readonly string[] {
  const { quotes } = useMarket();
  const [version, rerank] = useReducer((n: number) => n + 1, 0);

  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` signals that prices changed the ranking
  const order = useMemo(() => sortSymbols(symbols, sort, quotes), [symbols, sort, quotes, version]);

  useEffect(() => {
    if (!sort || sort.key === 'symbol') return;
    const timer = setInterval(() => {
      const next = sortSymbols(symbols, sort, quotes);
      if (next.some((symbol, i) => symbol !== order[i])) rerank();
    }, RESORT_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [symbols, sort, quotes, order]);

  return order;
}
