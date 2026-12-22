import { NSE_STOCKS, type StockSeed } from './nse-stocks.js';

/** The first `count` built-in stocks, topped up with synthetic ones so any N can be simulated. */
export function buildCatalog(count: number): StockSeed[] {
  const catalog = NSE_STOCKS.slice(0, count);
  for (let n = catalog.length + 1; n <= count; n++) {
    const id = String(n).padStart(4, '0');
    // spread synthetic price levels over 50..5000 deterministically
    catalog.push({ symbol: `SIM${id}`, company: `Simulated Company ${id}`, ltp: 50 + ((n * 7919) % 4950) });
  }
  return catalog;
}
