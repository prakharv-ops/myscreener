/**
 * Wire contract between the NestJS backend and the React client.
 * Types only (no runtime code), so both sides can import it without a build step.
 *
 * Every WebSocket message is a JSON envelope: { "event": string, "data": ... }.
 */

/** Values that change while the market is open. All of them are plain numbers. */
export interface QuoteValues {
  ltp: number;
  change: number;
  changePct: number;
  open: number;
  prevClose: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  high52: number;
  low52: number;
  avgPrice: number;
  turnover: number;
}

export type QuoteField = keyof QuoteValues;

export interface Quote extends QuoteValues {
  symbol: string;
}

/** Static reference data, served once over REST (GET /api/stocks). */
export interface StockInfo {
  symbol: string;
  company: string;
}

/** Only the fields that changed since the previous tick. */
export type QuoteDelta = [symbol: string, changed: Partial<QuoteValues>];

// ---------- client -> server ----------

export interface SymbolsPayload {
  symbols: string[];
}

export type ClientMessage =
  /** Start streaming these symbols (added to the client's current set). */
  | { event: 'subscribe'; data: SymbolsPayload }
  /** Stop streaming these symbols. */
  | { event: 'unsubscribe'; data: SymbolsPayload }
  /** Ask for full quotes again for everything currently subscribed. */
  | { event: 'refresh'; data?: undefined };

// ---------- server -> client ----------

export interface SnapshotPayload {
  seq: number;
  ts: number;
  quotes: Quote[];
}

export interface DeltaPayload {
  /** Tick number. Increases by one per simulation tick. */
  seq: number;
  /** Server time (epoch ms) at which the tick was produced. */
  ts: number;
  updates: QuoteDelta[];
}

export type ServerMessage =
  /** Full quotes: after subscribe/refresh, or to catch up a client that fell behind. */
  | { event: 'snapshot'; data: SnapshotPayload }
  | { event: 'delta'; data: DeltaPayload }
  /** Acknowledges a subscription change with the client's complete resulting set. */
  | { event: 'subscriptions'; data: { symbols: string[]; unknown: string[] } }
  | { event: 'error'; data: { message: string } };

// ---------- REST ----------

export interface SimulationStatus {
  running: boolean;
  tickIntervalMs: number;
  updateRatio: number;
  stockCount: number;
  seq: number;
  clients: number;
  /** Distinct symbols at least one client is watching. */
  watchedSymbols: number;
  runtimeConfigEnabled: boolean;
}
