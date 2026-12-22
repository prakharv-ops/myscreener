// Live quote shape shared by the server hub and the Market Watch page, plus the pure helpers around it.

export interface Quote {
  price: number;
  change: number;
  changePct: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  high52: number;
  low52: number;
  open: number;
  prevClose: number;
  /** Trading session: "Open", "Pre-market", "After hours" or "Closed". */
  session: string;
}
export type QuoteField = keyof Quote;
export type NumericField = Exclude<QuoteField, "session">;
export type QuotePatch = Partial<Quote>;

const YAHOO_FIELDS: Record<NumericField, string> = {
  price: "regularMarketPrice",
  change: "regularMarketChange",
  changePct: "regularMarketChangePercent",
  dayHigh: "regularMarketDayHigh",
  dayLow: "regularMarketDayLow",
  volume: "regularMarketVolume",
  high52: "fiftyTwoWeekHigh",
  low52: "fiftyTwoWeekLow",
  open: "regularMarketOpen",
  prevClose: "regularMarketPreviousClose",
};
const SESSIONS: Record<string, string> = { REGULAR: "Open", PRE: "Pre-market", POST: "After hours" };

/** Yahoo quote -> our fields. Missing values are left out; long floats are trimmed so noise doesn't count as a change. */
export function toQuote(raw: Record<string, unknown>): QuotePatch {
  const out: QuotePatch = {};
  for (const [field, name] of Object.entries(YAHOO_FIELDS) as [NumericField, string][]) {
    const v = raw[name];
    if (typeof v === "number" && Number.isFinite(v)) out[field] = Math.round(v * 1e4) / 1e4;
  }
  if (typeof raw.marketState === "string") out.session = SESSIONS[raw.marketState] ?? "Closed";
  return out;
}

/** Only the fields that differ from `prev`, or null when nothing changed. */
export function diffQuote(prev: QuotePatch | undefined, next: QuotePatch): QuotePatch | null {
  if (!prev) return next;
  const changed = Object.entries(next).filter(([k, v]) => prev[k as QuoteField] !== v);
  return changed.length ? (Object.fromEntries(changed) as QuotePatch) : null;
}
