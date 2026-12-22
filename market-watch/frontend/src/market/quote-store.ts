import type { Quote, QuoteDelta, QuoteField } from './protocol.ts';

type Listener = () => void;
/** Decides when queued notifications run. Defaults to once per animation frame. */
type Scheduler = (flush: () => void) => void;

/**
 * Latest quotes, kept outside React, observable one field at a time.
 *
 * A component subscribes to a single (symbol, field) pair, so a price change wakes only the cells showing that
 * price: no context value, no parent state and no row re-renders. Changes arriving within one frame are merged,
 * so however fast the server ticks, a cell renders at most once per frame, with the newest value.
 */
export class QuoteStore {
  private readonly quotes = new Map<string, Quote>();
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly dirty = new Set<string>();
  private readonly schedule: Scheduler;
  private flushQueued = false;

  constructor(schedule: Scheduler = (flush) => requestAnimationFrame(flush)) {
    this.schedule = schedule;
  }

  get<F extends QuoteField>(symbol: string, field: F): Quote[F] | undefined {
    return this.quotes.get(symbol)?.[field];
  }

  subscribe(symbol: string, field: QuoteField, listener: Listener): () => void {
    const key = keyOf(symbol, field);
    let group = this.listeners.get(key);
    if (!group) this.listeners.set(key, (group = new Set()));
    group.add(listener);
    return () => {
      group.delete(listener);
      if (group.size === 0 && this.listeners.get(key) === group) this.listeners.delete(key);
    };
  }

  applySnapshot(quotes: readonly Quote[]): void {
    for (const quote of quotes) {
      const { symbol, ...values } = quote;
      this.write(symbol, values, quote);
    }
  }

  applyDeltas(updates: readonly QuoteDelta[]): void {
    // A delta for a stock we have no base quote for is a straggler sent before the server saw our unsubscribe.
    for (const [symbol, changed] of updates) if (this.quotes.has(symbol)) this.write(symbol, changed);
  }

  /** Forget stocks that left the watchlist, so re-adding one never flashes an outdated price. */
  remove(symbols: Iterable<string>): void {
    for (const symbol of symbols) this.quotes.delete(symbol);
  }

  private write(symbol: string, changed: QuoteDelta[1], initial?: Quote): void {
    const current = this.quotes.get(symbol);
    if (!current && initial) this.quotes.set(symbol, { ...initial });
    for (const field of Object.keys(changed) as QuoteField[]) {
      if (current) {
        if (current[field] === changed[field]) continue;
        current[field] = changed[field]!;
      }
      const key = keyOf(symbol, field);
      if (this.listeners.has(key)) this.dirty.add(key);
    }
    if (this.dirty.size > 0 && !this.flushQueued) {
      this.flushQueued = true;
      this.schedule(this.flush);
    }
  }

  private readonly flush = (): void => {
    this.flushQueued = false;
    const keys = [...this.dirty];
    this.dirty.clear();
    for (const key of keys) this.listeners.get(key)?.forEach((notify) => notify());
  };
}

const keyOf = (symbol: string, field: QuoteField) => `${symbol}:${field}`;
