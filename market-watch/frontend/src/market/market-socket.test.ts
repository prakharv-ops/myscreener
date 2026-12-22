import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketSocket } from './market-socket.ts';

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: { event: string; data?: { symbols: string[] } }[] = [];
  onopen?: () => void;
  onclose?: () => void;
  constructor() {
    FakeSocket.all.push(this);
  }
  send = (raw: string) => this.sent.push(JSON.parse(raw));
  close = vi.fn();
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  drop() {
    this.readyState = 3;
    this.onclose?.();
  }
}
const latest = () => FakeSocket.all.at(-1)!;
const setup = () => {
  const socket = new MarketSocket({ url: 'ws://test', onMessage: vi.fn(), createSocket: () => new FakeSocket() as unknown as WebSocket });
  socket.connect();
  return socket;
};

describe('MarketSocket', () => {
  beforeEach(() => {
    FakeSocket.all = [];
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it('sends only the difference when the watchlist changes', () => {
    const socket = setup();
    latest().open();
    socket.setSymbols(['TCS', 'INFY']);
    expect(socket.setSymbols(['INFY', 'SBIN'])).toEqual({ removed: ['TCS'] });
    socket.setSymbols(['INFY', 'SBIN']);
    expect(latest().sent).toEqual([
      { event: 'subscribe', data: { symbols: ['TCS', 'INFY'] } },
      { event: 'subscribe', data: { symbols: ['SBIN'] } },
      { event: 'unsubscribe', data: { symbols: ['TCS'] } },
    ]);
  });

  it('reconnects by itself and restores the current watchlist', () => {
    const socket = setup();
    latest().open();
    socket.setSymbols(['TCS']);
    latest().drop();
    expect(socket.getStatus()).toBe('offline');
    socket.setSymbols(['TCS', 'ITC']); // changed while offline
    vi.advanceTimersByTime(500);
    expect(FakeSocket.all).toHaveLength(2);
    latest().open();
    expect(socket.getStatus()).toBe('live');
    expect(latest().sent).toEqual([{ event: 'subscribe', data: { symbols: ['TCS', 'ITC'] } }]);
  });

  it('backs off between attempts, up to a limit', () => {
    setup();
    for (let i = 0; i < 12; i++) {
      latest().drop();
      const before = FakeSocket.all.length;
      vi.advanceTimersByTime(Math.min(15_000, 500 * 2 ** i) / 2 - 1);
      expect(FakeSocket.all).toHaveLength(before);
      vi.advanceTimersByTime(15_000);
      expect(FakeSocket.all).toHaveLength(before + 1);
    }
  });

  it('retries immediately when refreshed while offline', () => {
    const socket = setup();
    latest().drop();
    socket.refresh();
    expect(FakeSocket.all).toHaveLength(2);
    expect(socket.getStatus()).toBe('connecting');
  });
});
