import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketContext } from '../../market/hooks.ts';
import type { Quote, QuoteDelta } from '../../market/protocol.ts';
import { QuoteStore } from '../../market/quote-store.ts';
import { countCellRender } from '../../perf/render-stats.ts';
import { MarketTable } from './MarketTable.tsx';

vi.mock('../../perf/render-stats.ts', () => ({ countCellRender: vi.fn() }));
const cellRenders = vi.mocked(countCellRender);

const quote = (symbol: string, ltp: number, volume = 12_500_000): Quote => ({
  symbol, ltp, change: 1, changePct: 1, open: 99, prevClose: 99, dayHigh: 999, dayLow: 1, volume, high52: 999, low52: 1, avgPrice: 100, turnover: 1e9,
});
const companies = new Map([['TCS', 'Tata Consultancy Services'], ['INFY', 'Infosys'], ['ITC', 'ITC Limited']]);
const CELLS_PER_ROW = 12;

function setup(symbols: string[]) {
  const quotes = new QuoteStore((flush) => flush()); // no waiting for animation frames
  quotes.applySnapshot([quote('TCS', 300), quote('INFY', 100), quote('ITC', 200)]);
  const market = { quotes, socket: null as never };
  const ui = (list: string[]) => <MarketContext value={market}><MarketTable symbols={list} companies={companies} /></MarketContext>;
  const view = render(ui(symbols));
  const text = (symbol: string, column: string) => document.querySelector(`[data-symbol="${symbol}"] [data-column="${column}"]`)?.textContent;
  cellRenders.mockClear();
  return { text, show: (list: string[]) => view.rerender(ui(list)), tick: (...updates: QuoteDelta[]) => act(() => quotes.applyDeltas(updates)) };
}
const rows = () => [...document.querySelectorAll('tbody tr')].map((row) => row.getAttribute('data-symbol'));

describe('MarketTable', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('re-renders exactly one cell when one value changes', () => {
    const { tick, text } = setup(['TCS', 'INFY', 'ITC']);
    tick(['TCS', { ltp: 305.5 }]);
    expect(text('TCS', 'ltp')).toBe('₹ 305.50');
    expect(cellRenders).toHaveBeenCalledTimes(1);
  });

  it('re-renders nothing when the change is invisible after formatting', () => {
    const { tick } = setup(['TCS']);
    tick(['TCS', { volume: 12_501_000 }]); // still "12.5M"
    expect(cellRenders).not.toHaveBeenCalled();
    tick(['TCS', { volume: 12_600_000 }]);
    expect(cellRenders).toHaveBeenCalledTimes(1);
  });

  it('adding or removing a stock leaves the other rows alone', () => {
    const { show } = setup(['TCS', 'INFY']);
    show(['TCS', 'INFY', 'ITC']);
    expect(cellRenders).toHaveBeenCalledTimes(CELLS_PER_ROW); // only the new row
    cellRenders.mockClear();
    show(['INFY', 'ITC']);
    expect(rows()).toEqual(['INFY', 'ITC']);
    expect(cellRenders).not.toHaveBeenCalled();
  });

  it('sorts by live price, re-ranks as prices move, and never re-renders cells to do it', () => {
    const { tick } = setup(['TCS', 'INFY', 'ITC']);
    const header = screen.getByRole('button', { name: 'LTP' });
    fireEvent.click(header);
    expect(rows()).toEqual(['INFY', 'ITC', 'TCS']);
    expect(header.closest('th')!.getAttribute('aria-sort')).toBe('ascending');

    tick(['INFY', { ltp: 500 }]);
    cellRenders.mockClear();
    act(() => vi.advanceTimersByTime(1_000));
    expect(rows()).toEqual(['ITC', 'TCS', 'INFY']);
    expect(cellRenders).not.toHaveBeenCalled();

    fireEvent.click(header);
    expect(rows()).toEqual(['INFY', 'TCS', 'ITC']);
    fireEvent.click(header);
    expect(rows()).toEqual(['TCS', 'INFY', 'ITC']); // back to selection order
  });
});
