/**
 * Where the Market Watch app (github.com/prakharv-ops/market-watch) is running.
 * It is a separate React + NestJS app, so the screener only links to it. Null hides the link.
 */
export const marketWatchUrl = (): string | null =>
  process.env.MARKET_WATCH_URL || (process.env.NODE_ENV === "production" ? null : "http://localhost:5173");
