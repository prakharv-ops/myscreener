import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import type { ClientMessage, ServerMessage } from '../../shared/protocol.js';
import { loadMarketConfig } from '../src/config/market.config.js';
import { createApp } from '../src/create-app.js';

let app: INestApplication;
let port: number;

beforeAll(async () => {
  app = await createApp(loadMarketConfig({ TICK_INTERVAL_MS: '50', UPDATE_RATIO: '1', HEARTBEAT_INTERVAL_MS: '150' }), { quiet: true });
  await app.listen(0);
  port = (app.getHttpServer().address() as AddressInfo).port;
});
afterAll(() => app.close());

class TestClient {
  readonly messages: ServerMessage[] = [];
  private constructor(readonly socket: WebSocket) {
    socket.on('message', (raw) => this.messages.push(JSON.parse(String(raw))));
  }
  static async connect(options?: { autoPong?: boolean }) {
    const socket = new WebSocket(`ws://localhost:${port}/ws`, options);
    const client = new TestClient(socket);
    await new Promise((resolve, reject) => socket.once('open', resolve).once('error', reject));
    return client;
  }
  send(message: ClientMessage) {
    this.socket.send(JSON.stringify(message));
  }
  async next<E extends ServerMessage['event']>(event: E, from = 0) {
    return waitFor(() => this.messages.slice(from).find((m): m is Extract<ServerMessage, { event: E }> => m.event === event));
  }
}
async function waitFor<T>(read: () => T | undefined, timeout = 2_000): Promise<T> {
  const deadline = Date.now() + timeout;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() > deadline) throw new Error('timed out');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}
const symbolsIn = (m: ServerMessage) => (m.event === 'delta' ? m.data.updates.map(([s]) => s) : m.event === 'snapshot' ? m.data.quotes.map((q) => q.symbol) : []);

describe('streaming', () => {
  it('answers a subscription with a full snapshot, then deltas', async () => {
    const client = await TestClient.connect();
    client.send({ event: 'subscribe', data: { symbols: ['TCS', 'NOPE'] } });
    const snapshot = await client.next('snapshot');
    expect(snapshot.data.quotes).toHaveLength(1);
    expect(snapshot.data.quotes[0]).toMatchObject({ symbol: 'TCS', high52: expect.any(Number), turnover: expect.any(Number) });
    expect((await client.next('subscriptions')).data).toEqual({ symbols: ['TCS'], unknown: ['NOPE'] });
    expect((await client.next('delta')).data.updates[0]![0]).toBe('TCS');
    client.socket.close();
  });

  it('keeps users independent and applies changes immediately', async () => {
    const [a, b] = await Promise.all([TestClient.connect(), TestClient.connect()]);
    a.send({ event: 'subscribe', data: { symbols: ['TCS', 'INFY'] } });
    b.send({ event: 'subscribe', data: { symbols: ['SBIN'] } });
    await Promise.all([a.next('delta'), b.next('delta')]);

    const from = a.messages.length;
    a.send({ event: 'unsubscribe', data: { symbols: ['TCS'] } });
    const ack = await a.next('subscriptions', from);
    const afterAck = a.messages.indexOf(ack) + 1;
    await a.next('delta', afterAck);
    expect(new Set(a.messages.slice(afterAck).flatMap(symbolsIn))).toEqual(new Set(['INFY']));
    expect(new Set(b.messages.flatMap(symbolsIn))).toEqual(new Set(['SBIN']));
    a.socket.close();
    b.socket.close();
  });

  it('resends everything on refresh', async () => {
    const client = await TestClient.connect();
    client.send({ event: 'subscribe', data: { symbols: ['TCS', 'INFY'] } });
    await client.next('delta');
    const from = client.messages.length;
    client.send({ event: 'refresh' });
    expect(symbolsIn(await client.next('snapshot', from))).toEqual(['TCS', 'INFY']);
    client.socket.close();
  });

  it('survives malformed input', async () => {
    const client = await TestClient.connect();
    client.socket.send('not json');
    client.socket.send(JSON.stringify({ event: 'subscribe', data: { symbols: 'TCS' } }));
    expect((await client.next('error')).data.message).toMatch(/symbols/);
    client.send({ event: 'subscribe', data: { symbols: ['TCS'] } });
    await client.next('snapshot');
    client.socket.close();
  });

  it('drops clients that stop answering pings and cleans up', async () => {
    const dead = await TestClient.connect({ autoPong: false });
    dead.send({ event: 'subscribe', data: { symbols: ['ITC'] } });
    await new Promise((resolve) => dead.socket.once('close', resolve));
    const status = await (await fetch(`http://localhost:${port}/api/simulation`)).json();
    expect(status).toMatchObject({ clients: 0, watchedSymbols: 0 });
  });
});

describe('REST', () => {
  const url = (path: string) => `http://localhost:${port}/api/${path}`;
  const patch = (body: object) => fetch(url('simulation'), { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

  it('lists the stocks', async () => {
    const stocks = await (await fetch(url('stocks'))).json();
    expect(stocks).toHaveLength(50);
    expect(stocks[0]).toEqual({ symbol: 'RELIANCE', company: 'Reliance Industries' });
  });

  it('changes the tick interval at runtime, within limits', async () => {
    expect((await patch({ tickIntervalMs: 10 })).status).toBe(400);
    expect((await patch({ updateRatio: 'fast' })).status).toBe(400);
    expect(await (await patch({ tickIntervalMs: 80 })).json()).toMatchObject({ tickIntervalMs: 80, running: true });
  });
});
