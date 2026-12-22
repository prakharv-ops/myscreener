import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import type { Quote, QuoteDelta, StockInfo } from '../../../shared/protocol.js';
import { MARKET_CONFIG, type MarketConfig } from '../config/market.config.js';
import { buildCatalog } from './catalog/build-catalog.js';
import { PriceSimulator } from './simulation/price-simulator.js';

export interface MarketTick {
  seq: number;
  ts: number;
  deltas: QuoteDelta[];
}

type TickListener = (tick: MarketTick) => void;

/** Owns the clock: advances the simulator at the configured interval and announces what changed. */
@Injectable()
export class MarketEngineService implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(MarketEngineService.name);
  private readonly simulator: PriceSimulator;
  private readonly listeners = new Set<TickListener>();
  private readonly stocks: readonly StockInfo[];
  private timer: NodeJS.Timeout | undefined;
  private tickIntervalMs: number;
  private updateRatio: number;
  private seq = 0;

  constructor(@Inject(MARKET_CONFIG) config: MarketConfig) {
    const catalog = buildCatalog(config.stockCount);
    this.simulator = new PriceSimulator(catalog);
    this.stocks = catalog.map(({ symbol, company }) => ({ symbol, company }));
    this.tickIntervalMs = config.tickIntervalMs;
    this.updateRatio = config.updateRatio;
  }

  onApplicationBootstrap(): void {
    this.start();
    this.logger.log(`Simulating ${this.stocks.length} stocks, tick every ${this.tickIntervalMs}ms, ${this.updateRatio * 100}% trade per tick`);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }

  onTick(listener: TickListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getStocks(): readonly StockInfo[] {
    return this.stocks;
  }

  hasStock(symbol: string): boolean {
    return this.simulator.has(symbol);
  }

  /** Current quotes plus the tick they belong to. Unknown symbols are skipped. */
  snapshot(symbols: Iterable<string>): { seq: number; ts: number; quotes: Readonly<Quote>[] } {
    const quotes: Readonly<Quote>[] = [];
    for (const symbol of symbols) {
      const quote = this.simulator.getQuote(symbol);
      if (quote) quotes.push(quote);
    }
    return { seq: this.seq, ts: Date.now(), quotes };
  }

  configure(change: { tickIntervalMs?: number; updateRatio?: number }): void {
    if (change.updateRatio !== undefined) this.updateRatio = change.updateRatio;
    if (change.tickIntervalMs !== undefined && change.tickIntervalMs !== this.tickIntervalMs) {
      this.tickIntervalMs = change.tickIntervalMs;
      if (this.timer) this.start();
    }
  }

  getState() {
    const { tickIntervalMs, updateRatio, seq } = this;
    return { running: this.timer !== undefined, tickIntervalMs, updateRatio, seq, stockCount: this.stocks.length };
  }

  private start(): void {
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), this.tickIntervalMs);
  }

  private tick(): void {
    const deltas = this.simulator.step(this.updateRatio);
    this.seq += 1;
    if (deltas.length === 0) return;
    const tick: MarketTick = { seq: this.seq, ts: Date.now(), deltas };
    for (const listener of this.listeners) listener(tick);
  }
}
