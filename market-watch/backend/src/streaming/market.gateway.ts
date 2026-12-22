import {
  ConnectedSocket,
  MessageBody,
  type OnGatewayConnection,
  type OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
} from '@nestjs/websockets';
import type { WebSocket } from 'ws';
import { MarketEngineService } from '../market/market-engine.service.js';
import { BroadcasterService } from './broadcaster.service.js';
import { HeartbeatService } from './heartbeat.service.js';
import { parseSymbols } from './parse-symbols.js';
import { SubscriptionRegistry } from './subscription-registry.js';

/** Translates client messages into registry changes. Holds no state and no market logic itself. */
@WebSocketGateway({
  path: '/ws',
  maxPayload: 128 * 1024, // a full 5,000-symbol subscription fits comfortably
  perMessageDeflate: false, // frames are small; compressing them costs more CPU than it saves
})
export class MarketGateway implements OnGatewayConnection<WebSocket>, OnGatewayDisconnect<WebSocket> {
  constructor(
    private readonly engine: MarketEngineService,
    private readonly registry: SubscriptionRegistry<WebSocket>,
    private readonly broadcaster: BroadcasterService,
    private readonly heartbeat: HeartbeatService,
  ) {}

  handleConnection(client: WebSocket): void {
    client.on('error', () => client.terminate()); // e.g. an oversized frame: drop that client only
    this.registry.addClient(client);
    this.heartbeat.track(client);
  }

  handleDisconnect(client: WebSocket): void {
    this.heartbeat.untrack(client);
    this.registry.removeClient(client);
  }

  @SubscribeMessage('subscribe')
  subscribe(@ConnectedSocket() client: WebSocket, @MessageBody() data: unknown): void {
    const symbols = parseSymbols(data);
    if (!symbols) return this.reject(client);
    const unknown = symbols.filter((symbol) => !this.engine.hasStock(symbol));
    const added = this.registry.subscribe(client, symbols.filter((symbol) => this.engine.hasStock(symbol)));
    this.broadcaster.sendSnapshot(client, added);
    this.acknowledge(client, unknown);
  }

  @SubscribeMessage('unsubscribe')
  unsubscribe(@ConnectedSocket() client: WebSocket, @MessageBody() data: unknown): void {
    const symbols = parseSymbols(data);
    if (!symbols) return this.reject(client);
    this.registry.unsubscribe(client, symbols);
    this.acknowledge(client, []);
  }

  @SubscribeMessage('refresh')
  refresh(@ConnectedSocket() client: WebSocket): void {
    this.broadcaster.sendSnapshot(client, this.registry.symbolsOf(client));
  }

  private acknowledge(client: WebSocket, unknown: string[]): void {
    this.broadcaster.send(client, { event: 'subscriptions', data: { symbols: [...this.registry.symbolsOf(client)], unknown } });
  }

  private reject(client: WebSocket): void {
    this.broadcaster.send(client, { event: 'error', data: { message: 'Expected data: { "symbols": string[] }' } });
  }
}
