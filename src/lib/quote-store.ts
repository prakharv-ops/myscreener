import type { Quote, QuoteField, QuotePatch } from "./quotes";

/**
 * Latest quotes, kept outside React and observable one field at a time, so a price change wakes only the cells
 * showing that price: no parent state, no row re-renders. Changes within one frame are merged.
 */
export class QuoteStore {
  private quotes = new Map<string, QuotePatch>();
  private listeners = new Map<string, Set<() => void>>();
  private dirty = new Set<string>();
  private queued = false;

  constructor(private schedule: (flush: () => void) => void = (flush) => void setTimeout(flush, 16)) {}

  get<F extends QuoteField>(symbol: string, field: F): Quote[F] | undefined {
    return this.quotes.get(symbol)?.[field] as Quote[F] | undefined;
  }

  subscribe(symbol: string, field: QuoteField, listener: () => void): () => void {
    const key = `${symbol}:${field}`;
    const group = this.listeners.get(key) ?? new Set();
    this.listeners.set(key, group.add(listener));
    return () => {
      group.delete(listener);
      if (!group.size && this.listeners.get(key) === group) this.listeners.delete(key);
    };
  }

  apply(symbol: string, patch: QuotePatch) {
    const current = this.quotes.get(symbol) ?? {};
    for (const field of Object.keys(patch) as QuoteField[]) {
      if (current[field] === patch[field]) continue;
      const key = `${symbol}:${field}`;
      if (this.listeners.has(key)) this.dirty.add(key);
    }
    this.quotes.set(symbol, { ...current, ...patch });
    if (this.dirty.size && !this.queued) {
      this.queued = true;
      this.schedule(() => {
        this.queued = false;
        const keys = [...this.dirty];
        this.dirty.clear();
        for (const k of keys) this.listeners.get(k)?.forEach((notify) => notify());
      });
    }
  }

  /** Forget stocks that left the watchlist, so re-adding one never shows an outdated price. */
  keepOnly(symbols: readonly string[]) {
    for (const s of this.quotes.keys()) if (!symbols.includes(s)) this.quotes.delete(s);
  }
}
