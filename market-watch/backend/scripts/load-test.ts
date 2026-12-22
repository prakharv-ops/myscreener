/**
 * Proves the backend serves many independent users at once.
 *
 *   npm run load-test                          50 users for 20s against ws://localhost:4100/ws
 *   npm run load-test -- --clients 500 --seconds 30
 *
 * Every simulated user picks a different random watchlist and changes it halfway. The test fails (exit 1) if
 * anyone receives a stock they didn't ask for, misses updates, sees ticks out of order, or gets disconnected.
 * Latency is comparable because client and server share a clock: run it on the same machine.
 */
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { WebSocket } from 'ws';
import type { ServerMessage, SimulationStatus, StockInfo } from '../../shared/protocol.d.ts';

const { values } = parseArgs({
  args: process.argv.slice(2).filter((arg) => arg !== '--'),
  options: {
    clients: { type: 'string', default: '50' },
    seconds: { type: 'string', default: '20' },
    symbols: { type: 'string', default: '20' },
    url: { type: 'string', default: 'http://localhost:4100' },
  },
});
const [CLIENTS, SECONDS, SYMBOLS] = [Number(values.clients), Number(values.seconds), Number(values.symbols)];
const wsUrl = `${values.url.replace(/^http/, 'ws')}/ws`;

const getJson = async <T>(path: string) => (await (await fetch(`${values.url}/api/${path}`)).json()) as T;
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const pick = <T>(items: readonly T[], count: number): T[] => {
  const pool = [...items];
  return Array.from({ length: Math.min(count, pool.length) }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
};

class User {
  readonly latencies: number[] = [];
  readonly symbolsSeen = new Set<string>();
  /** Null while a watchlist change is in flight: either set is legitimate until the server acknowledges. */
  private allowed: Set<string> | null = null;
  private lastSeq = -1;
  deltas = 0;
  updates = 0;
  bytes = 0;
  leaks = 0;
  outOfOrder = 0;
  dropped = false;
  private socket!: WebSocket;

  async connect(): Promise<void> {
    this.socket = new WebSocket(wsUrl);
    this.socket.on('message', (raw: Buffer) => this.receive(raw));
    await new Promise<void>((resolve, reject) => this.socket.once('open', () => resolve()).once('error', reject));
    this.socket.once('close', () => (this.dropped = true));
  }

  change(event: 'subscribe' | 'unsubscribe', symbols: string[]): void {
    this.allowed = null;
    this.socket.send(JSON.stringify({ event, data: { symbols } }));
  }

  disconnect(): void {
    this.socket.removeAllListeners('close');
    this.socket.close();
  }

  private receive(raw: Buffer): void {
    this.bytes += raw.length;
    const message = JSON.parse(String(raw)) as ServerMessage;
    if (message.event === 'subscriptions') this.allowed = new Set(message.data.symbols);
    if (message.event !== 'delta') return;
    const { seq, ts, updates } = message.data;
    this.deltas += 1;
    this.updates += updates.length;
    this.latencies.push(Date.now() - ts);
    if (seq <= this.lastSeq) this.outOfOrder += 1;
    this.lastSeq = seq;
    for (const [symbol] of updates) {
      this.symbolsSeen.add(symbol);
      if (this.allowed && !this.allowed.has(symbol)) this.leaks += 1;
    }
  }
}

const stocks = (await getJson<StockInfo[]>('stocks')).map((s) => s.symbol);
const before = await getJson<SimulationStatus>('simulation');
console.log(`${CLIENTS} users, ~${SYMBOLS} of ${before.stockCount} stocks each, tick every ${before.tickIntervalMs}ms, ${SECONDS}s\n`);

const users = Array.from({ length: CLIENTS }, () => new User());
await Promise.all(users.map((user) => user.connect()));
const watchlists = users.map(() => pick(stocks, Math.max(1, Math.round(SYMBOLS * (0.5 + Math.random())))));
users.forEach((user, i) => user.change('subscribe', watchlists[i]!));

const loopDelay = monitorEventLoopDelay();
loopDelay.enable();
const start = await getJson<SimulationStatus>('simulation');
const startedAt = Date.now();
await sleep((SECONDS * 1000) / 2);
users.forEach((user, i) => user.change('unsubscribe', watchlists[i]!.slice(0, Math.floor(watchlists[i]!.length / 2))));
await sleep((SECONDS * 1000) / 2);
const end = await getJson<SimulationStatus>('simulation');
const elapsed = (Date.now() - startedAt) / 1000;

const sum = (read: (user: User) => number) => users.reduce((total, user) => total + read(user), 0);
const latencies = users.flatMap((u) => u.latencies).sort((a, b) => a - b);
const percentile = (p: number) => latencies[Math.min(latencies.length - 1, Math.floor(latencies.length * p))] ?? NaN;
const ticks = end.seq - start.seq;
const starved = users.filter((u, i) => u.deltas === 0 || watchlists[i]!.some((s) => !u.symbolsSeen.has(s))).length;
const checks: [name: string, passed: boolean, detail: string][] = [
  ['All users connected at the same time', start.clients >= CLIENTS && end.clients >= CLIENTS, `${end.clients} connected at the end`],
  ['Nobody was disconnected', users.every((u) => !u.dropped), `${users.filter((u) => u.dropped).length} dropped`],
  ["Isolation: no user got another user's stocks", sum((u) => u.leaks) === 0, `${sum((u) => u.leaks)} leaks in ${sum((u) => u.updates).toLocaleString('en')} updates`],
  ['Every user got updates for every stock they picked', starved === 0, `${starved} users missing some`],
  ['Ticks arrived in order', sum((u) => u.outOfOrder) === 0, `${sum((u) => u.outOfOrder)} out of order`],
  ['Simulation kept its pace (>= 95% of ticks)', ticks >= ((elapsed * 1000) / start.tickIntervalMs) * 0.95, `${ticks} ticks in ${elapsed.toFixed(1)}s`],
];

console.log(`Messages   ${Math.round(sum((u) => u.deltas) / elapsed).toLocaleString('en')}/s, stock updates ${Math.round(sum((u) => u.updates) / elapsed).toLocaleString('en')}/s`);
console.log(`Bandwidth  ${(sum((u) => u.bytes) / elapsed / 1024 / CLIENTS).toFixed(1)} KB/s per user`);
console.log(`Latency    p50 ${percentile(0.5)}ms, p95 ${percentile(0.95)}ms, p99 ${percentile(0.99)}ms, max ${latencies.at(-1)}ms (tick created -> received by the user)`);
console.log(`           test client's own event-loop delay p99: ${(loopDelay.percentile(99) / 1e6).toFixed(1)}ms\n`);
for (const [name, passed, detail] of checks) console.log(`${passed ? 'PASS' : 'FAIL'}  ${name} (${detail})`);

users.forEach((user) => user.disconnect());
process.exitCode = checks.every(([, passed]) => passed) ? 0 : 1;
