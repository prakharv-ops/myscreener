import { Inject, Injectable, type OnApplicationShutdown } from '@nestjs/common';
import type { WebSocket } from 'ws';
import { MARKET_CONFIG, type MarketConfig } from '../config/market.config.js';

/** Pings clients and drops the ones that vanished without closing (lost Wi-Fi, laptop lid, killed tab). */
@Injectable()
export class HeartbeatService implements OnApplicationShutdown {
  private readonly awaitingPong = new Set<WebSocket>();
  private readonly tracked = new Set<WebSocket>();
  private readonly timer: NodeJS.Timeout;

  constructor(@Inject(MARKET_CONFIG) config: MarketConfig) {
    this.timer = setInterval(() => this.sweep(), config.heartbeatIntervalMs);
  }

  track(client: WebSocket): void {
    this.tracked.add(client);
    client.on('pong', () => this.awaitingPong.delete(client));
  }

  untrack(client: WebSocket): void {
    this.tracked.delete(client);
    this.awaitingPong.delete(client);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  private sweep(): void {
    for (const client of this.tracked) {
      if (this.awaitingPong.has(client)) {
        client.terminate(); // no answer since the last sweep; triggers the normal disconnect path
        continue;
      }
      this.awaitingPong.add(client);
      client.ping();
    }
  }
}
