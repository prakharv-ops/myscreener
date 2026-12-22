import type { Quote, QuoteDelta, QuoteField, QuoteValues } from '../../../../shared/protocol.js';
import type { StockSeed } from '../catalog/nse-stocks.js';
import { gaussian, type Random } from './random.js';

/** NSE minimum price movement. */
const TICK_SIZE = 0.05;
/** Typical relative price move of one trade. */
const VOLATILITY = 0.0006;
/** Pull back towards the opening level, so prices don't wander off during a long demo. */
const MEAN_REVERSION = 0.002;
/** Daily circuit limit around the previous close. */
const CIRCUIT = 0.1;

const round2 = (n: number) => Math.round(n * 100) / 100;
const toTick = (price: number) => round2(Math.round(price / TICK_SIZE) * TICK_SIZE);

interface Instrument {
  quote: Quote;
  anchor: number;
  averageLot: number;
}

/**
 * Pure in-memory market model: no timers, no I/O, randomness injected.
 * `step()` moves part of the market and reports exactly which fields changed.
 */
export class PriceSimulator {
  private readonly instruments = new Map<string, Instrument>();

  constructor(
    seeds: readonly StockSeed[],
    private readonly random: Random = Math.random,
  ) {
    for (const seed of seeds) this.instruments.set(seed.symbol, this.createInstrument(seed));
  }

  has(symbol: string): boolean {
    return this.instruments.has(symbol);
  }

  /** The live object: callers must not mutate it. */
  getQuote(symbol: string): Readonly<Quote> | undefined {
    return this.instruments.get(symbol)?.quote;
  }

  /** Each stock trades with probability `updateRatio`. Returns only fields whose value really changed. */
  step(updateRatio: number): QuoteDelta[] {
    const deltas: QuoteDelta[] = [];
    for (const [symbol, instrument] of this.instruments) {
      if (this.random() >= updateRatio) continue;
      const changed = this.trade(instrument);
      if (changed) deltas.push([symbol, changed]);
    }
    return deltas;
  }

  private trade({ quote, anchor, averageLot }: Instrument): Partial<QuoteValues> | null {
    const drift = ((anchor - quote.ltp) / anchor) * MEAN_REVERSION;
    const raw = quote.ltp * (1 + drift + gaussian(this.random) * VOLATILITY);
    const ltp = toTick(Math.min(quote.prevClose * (1 + CIRCUIT), Math.max(quote.prevClose * (1 - CIRCUIT), raw)));
    const lot = Math.max(1, Math.round(averageLot * this.random() * 2));
    const turnover = Math.round(quote.turnover + lot * ltp);
    const volume = quote.volume + lot;

    return assignChanged(quote, {
      ltp,
      change: round2(ltp - quote.prevClose),
      changePct: round2((ltp / quote.prevClose - 1) * 100),
      dayHigh: Math.max(quote.dayHigh, ltp),
      dayLow: Math.min(quote.dayLow, ltp),
      high52: Math.max(quote.high52, ltp),
      low52: Math.min(quote.low52, ltp),
      volume,
      turnover,
      avgPrice: round2(turnover / volume),
    });
  }

  private createInstrument(seed: StockSeed): Instrument {
    const { symbol, ltp } = seed;
    const between = (min: number, max: number) => min + this.random() * (max - min);
    const changePct = seed.changePct ?? round2(between(-2, 2));
    const prevClose = round2(ltp / (1 + changePct / 100));
    const open = toTick(prevClose + (ltp - prevClose) * between(0.1, 0.5));
    const dayHigh = seed.dayHigh ?? toTick(Math.max(ltp, open) * between(1.001, 1.008));
    const dayLow = seed.dayLow ?? toTick(Math.min(ltp, open) * between(0.992, 0.999));
    const volume = seed.volume ?? Math.round(between(0.5e6, 12e6));
    const avgPrice = round2((dayHigh + dayLow + ltp) / 3);
    const quote: Quote = {
      symbol,
      ltp,
      change: round2(ltp - prevClose),
      changePct,
      open,
      prevClose,
      dayHigh,
      dayLow,
      volume,
      high52: seed.high52 ?? toTick(ltp * between(1.08, 1.35)),
      low52: seed.low52 ?? toTick(ltp * between(0.65, 0.92)),
      avgPrice,
      turnover: Math.round(avgPrice * volume),
    };
    return { quote, anchor: ltp, averageLot: volume / 20_000 };
  }
}

/** Copies `next` onto `quote` and returns the fields that differ, or null if none do. */
function assignChanged(quote: Quote, next: Partial<QuoteValues>): Partial<QuoteValues> | null {
  let changed: Partial<QuoteValues> | null = null;
  for (const field of Object.keys(next) as QuoteField[]) {
    const value = next[field]!;
    if (quote[field] === value) continue;
    quote[field] = value;
    (changed ??= {})[field] = value;
  }
  return changed;
}
