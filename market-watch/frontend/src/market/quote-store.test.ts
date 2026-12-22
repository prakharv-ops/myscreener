import { describe, expect, it, vi } from 'vitest';
import type { Quote } from './protocol.ts';
import { QuoteStore } from './quote-store.ts';

const quote = (symbol: string, ltp = 100): Quote => ({
  symbol, ltp, change: 1, changePct: 1, open: 99, prevClose: 99, dayHigh: 101, dayLow: 98, volume: 1_000, high52: 120, low52: 80, avgPrice: 100, turnover: 100_000,
});
const setup = () => {
  const frames: (() => void)[] = [];
  const store = new QuoteStore((flush) => frames.push(flush));
  store.applySnapshot([quote('TCS'), quote('INFY')]);
  return { store, frames, nextFrame: () => frames.splice(0).forEach((flush) => flush()) };
};

describe('QuoteStore', () => {
  it('notifies only the exact field that changed', () => {
    const { store, nextFrame } = setup();
    const [ltp, volume, other] = [vi.fn(), vi.fn(), vi.fn()];
    store.subscribe('TCS', 'ltp', ltp);
    store.subscribe('TCS', 'volume', volume);
    store.subscribe('INFY', 'ltp', other);
    store.applyDeltas([['TCS', { ltp: 101 }]]);
    nextFrame();
    expect(ltp).toHaveBeenCalledTimes(1);
    expect(volume).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });

  it('merges a burst of ticks into one notification per frame, with the latest value', () => {
    const { store, frames, nextFrame } = setup();
    const seen: unknown[] = [];
    store.subscribe('TCS', 'ltp', () => seen.push(store.get('TCS', 'ltp')));
    for (let price = 101; price <= 150; price++) store.applyDeltas([['TCS', { ltp: price }]]);
    expect(frames).toHaveLength(1);
    nextFrame();
    expect(seen).toEqual([150]);
  });

  it('ignores values that did not change, including in a repeated snapshot', () => {
    const { store, frames } = setup();
    store.subscribe('TCS', 'ltp', vi.fn());
    store.applyDeltas([['TCS', { ltp: 100 }]]);
    store.applySnapshot([quote('TCS')]);
    expect(frames).toHaveLength(0);
  });

  it('drops late updates for removed stocks', () => {
    const { store } = setup();
    store.remove(['TCS']);
    store.applyDeltas([['TCS', { ltp: 5 }]]);
    expect(store.get('TCS', 'ltp')).toBeUndefined();
  });
});
