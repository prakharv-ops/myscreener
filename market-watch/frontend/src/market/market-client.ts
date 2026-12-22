import { MarketSocket } from './market-socket.ts';
import type { StockInfo } from './protocol.ts';
import { QuoteStore } from './quote-store.ts';

const webSocketUrl = (): string => {
  const configured = import.meta.env.VITE_WS_URL as string | undefined;
  return configured ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${import.meta.env.BASE_URL}ws`;
};

/** Wires the socket to the store. React sees only this object, through context. */
export class MarketClient {
  readonly quotes = new QuoteStore();
  readonly socket = new MarketSocket({
    url: webSocketUrl(),
    onMessage: (message) => {
      if (message.event === 'delta') this.quotes.applyDeltas(message.data.updates);
      else if (message.event === 'snapshot') this.quotes.applySnapshot(message.data.quotes);
      else if (message.event === 'error') console.warn(`Market server: ${message.data.message}`);
    },
  });

  watch(symbols: readonly string[]): void {
    const { removed } = this.socket.setSymbols(symbols);
    this.quotes.remove(removed);
  }
}

export async function fetchStocks(signal: AbortSignal): Promise<StockInfo[]> {
  const base = (import.meta.env.VITE_API_URL as string | undefined) ?? import.meta.env.BASE_URL.replace(/\/$/, '');
  const response = await fetch(`${base}/api/stocks`, { signal });
  if (!response.ok) throw new Error(`Could not load stocks (HTTP ${response.status})`);
  return (await response.json()) as StockInfo[];
}
