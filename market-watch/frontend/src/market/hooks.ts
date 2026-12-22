import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { fetchStocks, type MarketClient } from './market-client.ts';
import type { ConnectionStatus } from './market-socket.ts';
import type { QuoteField, StockInfo } from './protocol.ts';

/** The client never changes identity, so this context never causes a re-render. */
export const MarketContext = createContext<Pick<MarketClient, 'quotes' | 'socket'> | null>(null);

export function useMarket() {
  const market = useContext(MarketContext);
  if (!market) throw new Error('MarketContext is missing');
  return market;
}

/**
 * Subscribes to one field of one stock.
 * `select` maps it to what is displayed: if 12,512,300 -> 12,518,900 still reads "12.5M", nothing re-renders.
 */
export function useQuoteField<T>(symbol: string, field: QuoteField, select: (value: number) => T): T | undefined {
  const { quotes } = useMarket();
  const subscribe = useCallback((notify: () => void) => quotes.subscribe(symbol, field, notify), [quotes, symbol, field]);
  return useSyncExternalStore(subscribe, () => {
    const value = quotes.get(symbol, field);
    return value === undefined ? undefined : select(value);
  });
}

export function useConnectionStatus(): ConnectionStatus {
  const { socket } = useMarket();
  return useSyncExternalStore(socket.onStatusChange, socket.getStatus);
}

/** The stock list. Refetches when the connection comes back, in case the first attempt failed. */
export function useStocks(): { stocks: readonly StockInfo[]; failed: boolean } {
  const [state, setState] = useState<{ stocks: readonly StockInfo[]; failed: boolean }>({ stocks: [], failed: false });
  const live = useConnectionStatus() === 'live';
  const missing = state.stocks.length === 0;
  useEffect(() => {
    if (!missing) return;
    const controller = new AbortController();
    fetchStocks(controller.signal)
      .then((stocks) => setState({ stocks, failed: false }))
      .catch(() => controller.signal.aborted || setState({ stocks: [], failed: true }));
    return () => controller.abort();
  }, [missing, live]);
  return state;
}
