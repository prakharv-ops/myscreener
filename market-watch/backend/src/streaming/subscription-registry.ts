import { Injectable } from '@nestjs/common';

/**
 * Who is watching what, indexed both ways:
 *  - client -> symbols: each user's own watchlist, so users can never affect one another
 *  - symbol -> clients: lets a tick go straight to the interested clients instead of scanning everyone
 *
 * Generic over the client type so it can be tested without sockets.
 */
@Injectable()
export class SubscriptionRegistry<Client extends object = object> {
  private readonly symbolsByClient = new Map<Client, Set<string>>();
  private readonly clientsBySymbol = new Map<string, Set<Client>>();

  get clientCount(): number {
    return this.symbolsByClient.size;
  }

  get watchedSymbolCount(): number {
    return this.clientsBySymbol.size;
  }

  clients(): IterableIterator<Client> {
    return this.symbolsByClient.keys();
  }

  addClient(client: Client): void {
    if (!this.symbolsByClient.has(client)) this.symbolsByClient.set(client, new Set());
  }

  removeClient(client: Client): void {
    this.unsubscribe(client, [...this.symbolsOf(client)]);
    this.symbolsByClient.delete(client);
  }

  /** Returns only the symbols that are new for this client. */
  subscribe(client: Client, symbols: Iterable<string>): string[] {
    const own = this.symbolsByClient.get(client);
    if (!own) return [];
    const added: string[] = [];
    for (const symbol of symbols) {
      if (own.has(symbol)) continue;
      own.add(symbol);
      let watchers = this.clientsBySymbol.get(symbol);
      if (!watchers) this.clientsBySymbol.set(symbol, (watchers = new Set()));
      watchers.add(client);
      added.push(symbol);
    }
    return added;
  }

  unsubscribe(client: Client, symbols: Iterable<string>): void {
    const own = this.symbolsByClient.get(client);
    if (!own) return;
    for (const symbol of symbols) {
      if (!own.delete(symbol)) continue;
      const watchers = this.clientsBySymbol.get(symbol);
      watchers?.delete(client);
      if (watchers?.size === 0) this.clientsBySymbol.delete(symbol);
    }
  }

  symbolsOf(client: Client): ReadonlySet<string> {
    return this.symbolsByClient.get(client) ?? new Set();
  }

  watchersOf(symbol: string): ReadonlySet<Client> | undefined {
    return this.clientsBySymbol.get(symbol);
  }
}
