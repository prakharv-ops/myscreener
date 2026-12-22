import { describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { loadMarketConfig } from '../src/config/market.config.js';
import { MarketEngineService } from '../src/market/market-engine.service.js';
import { BroadcasterService } from '../src/streaming/broadcaster.service.js';
import { SubscriptionRegistry } from '../src/streaming/subscription-registry.js';

const setup = () => {
  const config = loadMarketConfig({ MAX_BUFFERED_BYTES: '1024' });
  const engine = new MarketEngineService(config);
  const registry = new SubscriptionRegistry<WebSocket>();
  const broadcaster = new BroadcasterService(engine, registry, config);
  const client = { readyState: WebSocket.OPEN as number, bufferedAmount: 0, send: vi.fn() };
  registry.addClient(client as unknown as WebSocket);
  registry.subscribe(client as unknown as WebSocket, ['TCS', 'INFY']);
  const received = () => client.send.mock.calls.map(([frame]) => JSON.parse(frame as string));
  const tick = (seq: number, ...symbols: string[]) => broadcaster.broadcast({ seq, ts: seq, deltas: symbols.map((s) => [s, { ltp: seq }]) });
  return { client, received, tick };
};

describe('BroadcasterService', () => {
  it('sends one frame per tick with only the watched symbols', () => {
    const { received, tick } = setup();
    tick(1, 'TCS', 'SBIN', 'INFY');
    tick(2, 'SBIN');
    expect(received()).toEqual([{ event: 'delta', data: { seq: 1, ts: 1, updates: [['TCS', { ltp: 1 }], ['INFY', { ltp: 1 }]] } }]);
  });

  it('stops feeding a slow client, then catches it up with a snapshot', () => {
    const { client, received, tick } = setup();
    client.bufferedAmount = 5_000;
    tick(1, 'TCS');
    tick(2, 'TCS');
    expect(received()).toEqual([]); // nothing piled up

    client.bufferedAmount = 0;
    tick(3, 'INFY');
    const [snapshot, delta] = received();
    expect(snapshot.event).toBe('snapshot');
    expect(snapshot.data.quotes.map((q: { symbol: string }) => q.symbol)).toEqual(['TCS']);
    expect(delta).toMatchObject({ event: 'delta', data: { seq: 3 } });
  });

  it('skips sockets that are closing', () => {
    const { client, tick } = setup();
    client.readyState = WebSocket.CLOSING;
    tick(1, 'TCS');
    expect(client.send).not.toHaveBeenCalled();
  });
});
