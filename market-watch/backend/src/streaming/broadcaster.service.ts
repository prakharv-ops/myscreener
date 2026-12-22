import { Inject, Injectable, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { WebSocket } from 'ws';
import type { ServerMessage } from '../../../shared/protocol.js';
import { MARKET_CONFIG, type MarketConfig } from '../config/market.config.js';
import { MarketEngineService, type MarketTick } from '../market/market-engine.service.js';
import { SubscriptionRegistry } from './subscription-registry.js';

/**
 * Fans each market tick out to the clients that need it.
 *
 *  - Every changed stock is serialised once, however many clients watch it.
 *  - Stocks nobody watches are never serialised.
 *  - Each client gets at most one frame per tick, holding only its own symbols.
 *  - A client that can't keep up is skipped rather than buffered without limit. Once it drains, it gets a
 *    snapshot of what it missed: for prices, the latest value matters, not every step in between.
 */
@Injectable()
export class BroadcasterService implements OnModuleInit, OnModuleDestroy {
  /** Symbols whose ticks were withheld from a slow client. */
  private readonly missed = new WeakMap<WebSocket, Set<string>>();
  private stopListening: (() => void) | undefined;

  constructor(
    private readonly engine: MarketEngineService,
    private readonly registry: SubscriptionRegistry<WebSocket>,
    @Inject(MARKET_CONFIG) private readonly config: MarketConfig,
  ) {}

  onModuleInit(): void {
    this.stopListening = this.engine.onTick((tick) => this.broadcast(tick));
  }

  onModuleDestroy(): void {
    this.stopListening?.();
  }

  send(client: WebSocket, message: ServerMessage): void {
    if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(message));
  }

  sendSnapshot(client: WebSocket, symbols: Iterable<string>): void {
    const data = this.engine.snapshot(symbols);
    if (data.quotes.length > 0) this.send(client, { event: 'snapshot', data });
  }

  broadcast({ seq, ts, deltas }: MarketTick): void {
    const outbox = new Map<WebSocket, string[]>();

    for (const delta of deltas) {
      const watchers = this.registry.watchersOf(delta[0]);
      if (!watchers) continue;
      const json = JSON.stringify(delta);
      for (const client of watchers) {
        if (this.isBehind(client)) {
          this.markMissed(client, delta[0]);
          continue;
        }
        const parts = outbox.get(client);
        if (parts) parts.push(json);
        else outbox.set(client, [json]);
      }
    }

    // Reuses the per-stock JSON above instead of stringifying the whole frame per client.
    const head = `{"event":"delta","data":{"seq":${seq},"ts":${ts},"updates":[`;
    for (const [client, parts] of outbox) {
      if (client.readyState !== WebSocket.OPEN) continue;
      this.catchUp(client);
      client.send(`${head}${parts.join(',')}]}}`);
    }
  }

  private isBehind(client: WebSocket): boolean {
    return client.bufferedAmount > this.config.maxBufferedBytes;
  }

  private markMissed(client: WebSocket, symbol: string): void {
    const symbols = this.missed.get(client);
    if (symbols) symbols.add(symbol);
    else this.missed.set(client, new Set([symbol]));
  }

  private catchUp(client: WebSocket): void {
    const missed = this.missed.get(client);
    if (!missed) return;
    this.missed.delete(client);
    const current = this.registry.symbolsOf(client);
    this.sendSnapshot(client, [...missed].filter((symbol) => current.has(symbol)));
  }
}
