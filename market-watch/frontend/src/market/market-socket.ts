import type { ClientMessage, ServerMessage } from './protocol.ts';

export type ConnectionStatus = 'connecting' | 'live' | 'offline';

interface MarketSocketOptions {
  url: string;
  onMessage: (message: ServerMessage) => void;
  createSocket?: (url: string) => WebSocket;
}

const MAX_RETRY_DELAY_MS = 15_000;

/**
 * A WebSocket that reconnects with back-off and restores the watchlist by itself.
 * `setSymbols` is declarative: it diffs against what the server already streams and sends only the difference.
 */
export class MarketSocket {
  private readonly options: MarketSocketOptions;
  private readonly statusListeners = new Set<() => void>();
  private socket: WebSocket | null = null;
  private symbols = new Set<string>();
  private status: ConnectionStatus = 'connecting';
  private attempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(options: MarketSocketOptions) {
    this.options = options;
  }

  readonly getStatus = (): ConnectionStatus => this.status;

  readonly onStatusChange = (listener: () => void): (() => void) => {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  };

  connect(): void {
    clearTimeout(this.retryTimer);
    this.release();
    const socket = (this.options.createSocket ?? ((url) => new WebSocket(url)))(this.options.url);
    this.socket = socket;
    socket.onopen = () => {
      this.attempts = 0;
      this.setStatus('live');
      if (this.symbols.size > 0) this.send({ event: 'subscribe', data: { symbols: [...this.symbols] } });
    };
    socket.onmessage = (event: MessageEvent<string>) => this.options.onMessage(JSON.parse(event.data) as ServerMessage);
    socket.onclose = () => {
      this.setStatus('offline');
      // Jitter keeps a crowd of clients from reconnecting in the same instant after a restart.
      const delay = Math.min(MAX_RETRY_DELAY_MS, 500 * 2 ** this.attempts++) * (0.5 + Math.random() / 2);
      this.retryTimer = setTimeout(() => this.connect(), delay);
    };
  }

  close(): void {
    clearTimeout(this.retryTimer);
    this.release();
  }

  setSymbols(next: readonly string[]): { removed: string[] } {
    const wanted = new Set(next);
    const added = next.filter((symbol) => !this.symbols.has(symbol));
    const removed = [...this.symbols].filter((symbol) => !wanted.has(symbol));
    this.symbols = wanted;
    if (added.length > 0) this.send({ event: 'subscribe', data: { symbols: added } });
    if (removed.length > 0) this.send({ event: 'unsubscribe', data: { symbols: removed } });
    return { removed };
  }

  /** Fresh quotes if connected, otherwise retry now instead of waiting for the back-off. */
  refresh(): void {
    if (this.status === 'live') this.send({ event: 'refresh' });
    else {
      this.setStatus('connecting');
      this.connect();
    }
  }

  private send(message: ClientMessage): void {
    // Anything not sent while offline is covered by the full subscribe on reconnect.
    if (this.socket?.readyState === 1) this.socket.send(JSON.stringify(message));
  }

  private release(): void {
    if (!this.socket) return;
    this.socket.onopen = this.socket.onmessage = this.socket.onclose = null;
    this.socket.close();
    this.socket = null;
  }

  private setStatus(status: ConnectionStatus): void {
    if (status === this.status) return;
    this.status = status;
    this.statusListeners.forEach((notify) => notify());
  }
}
