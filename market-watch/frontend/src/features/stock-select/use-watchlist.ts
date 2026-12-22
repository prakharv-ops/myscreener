import { useCallback, useState } from 'react';

const STORAGE_KEY = 'market-watch:symbols';
/** First visit: the nine stocks in the reference design. */
export const DEFAULT_WATCHLIST: readonly string[] = ['RELIANCE', 'TCS', 'HDFCBANK', 'INFY', 'ICICIBANK', 'SBIN', 'BHARTIARTL', 'ITC', 'KOTAKBANK'];

function load(): readonly string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (Array.isArray(saved) && saved.every((s) => typeof s === 'string')) return saved as string[];
  } catch {
    // storage blocked or corrupted: fall back to the defaults
  }
  return DEFAULT_WATCHLIST;
}

/** The user's selection, remembered in this browser. */
export function useWatchlist() {
  const [symbols, setSymbols] = useState(load);
  const update = useCallback((next: readonly string[]) => {
    setSymbols(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // still works for this visit
    }
  }, []);
  return [symbols, update] as const;
}
