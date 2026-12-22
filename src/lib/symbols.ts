/** Most stocks one watchlist can hold. */
export const MAX_WATCH = 100;

/** "AAPL,TCS.NS" -> clean, unique symbols, at most `max`. */
export const parseSymbols = (text: string | null, max: number): string[] =>
  [...new Set((text ?? "").split(",").map((s) => s.trim()).filter((s) => /^[A-Za-z0-9.\-^=]{1,15}$/.test(s)))].slice(0, max);
