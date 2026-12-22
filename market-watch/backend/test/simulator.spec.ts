import { describe, expect, it } from 'vitest';
import type { QuoteField } from '../../shared/protocol.js';
import { loadMarketConfig } from '../src/config/market.config.js';
import { buildCatalog } from '../src/market/catalog/build-catalog.js';
import { PriceSimulator } from '../src/market/simulation/price-simulator.js';
import { seededRandom } from '../src/market/simulation/random.js';

const simulator = (count = 50, seed = 1) => new PriceSimulator(buildCatalog(count), seededRandom(seed));

describe('PriceSimulator', () => {
  it('opens on the figures from the reference design', () => {
    expect(simulator().getQuote('RELIANCE')).toMatchObject({ ltp: 1425.6, changePct: 2.35, dayHigh: 1430, dayLow: 1398.2, volume: 12_500_000, high52: 1620, low52: 1210.3 });
  });

  it('reports exactly the fields that changed, and nothing else', () => {
    const sim = simulator();
    const symbols = buildCatalog(50).map((s) => s.symbol);
    for (let tick = 0; tick < 200; tick++) {
      const before = new Map(symbols.map((s) => [s, { ...sim.getQuote(s)! }]));
      const deltas = new Map(sim.step(0.5));
      for (const symbol of symbols) {
        const previous = before.get(symbol)!;
        const current = sim.getQuote(symbol)!;
        const actual = (Object.keys(current) as QuoteField[]).filter((f) => current[f] !== previous[f]);
        expect(Object.keys(deltas.get(symbol) ?? {}).sort()).toEqual(actual.sort());
      }
    }
  });

  it('keeps every quote consistent over a long run', () => {
    const sim = simulator(80, 42);
    for (let tick = 0; tick < 5_000; tick++) sim.step(1);
    for (const { symbol } of buildCatalog(80)) {
      const q = sim.getQuote(symbol)!;
      expect(q.dayLow).toBeLessThanOrEqual(q.ltp);
      expect(q.dayHigh).toBeGreaterThanOrEqual(q.ltp);
      expect(q.low52).toBeLessThanOrEqual(q.dayLow);
      expect(q.high52).toBeGreaterThanOrEqual(q.dayHigh);
      expect(Math.abs(q.changePct)).toBeLessThanOrEqual(10.1); // circuit limit
      expect(q.change).toBeCloseTo(q.ltp - q.prevClose, 2);
      expect(Math.round(q.ltp * 100) % 5).toBe(0); // 0.05 tick size
    }
  });

  it('honours the update ratio', () => {
    const sim = simulator(1_000);
    expect(sim.step(0)).toHaveLength(0);
    expect(sim.step(1)).toHaveLength(1_000);
    const half = sim.step(0.5).length;
    expect(half).toBeGreaterThan(400);
    expect(half).toBeLessThan(600);
  });
});

describe('buildCatalog', () => {
  it.each([1, 9, 50, 51, 2_000])('provides exactly %i unique stocks', (n) => {
    const symbols = buildCatalog(n).map((s) => s.symbol);
    expect(new Set(symbols).size).toBe(n);
  });
});

describe('loadMarketConfig', () => {
  it('uses defaults and reads overrides', () => {
    expect(loadMarketConfig({})).toMatchObject({ stockCount: 50, tickIntervalMs: 500, updateRatio: 0.5, allowRuntimeConfig: true });
    expect(loadMarketConfig({ STOCK_COUNT: '500', TICK_INTERVAL_MS: '100' })).toMatchObject({ stockCount: 500, tickIntervalMs: 100 });
    expect(loadMarketConfig({ NODE_ENV: 'production' }).allowRuntimeConfig).toBe(false);
  });
  it.each([{ TICK_INTERVAL_MS: '0' }, { STOCK_COUNT: 'many' }, { UPDATE_RATIO: '2' }, { STOCK_COUNT: '1.5' }])('rejects %o', (env) => {
    expect(() => loadMarketConfig(env)).toThrow(/must be/);
  });
});
