// Stock names for the Market Watch picker. A text search over 20,000 rows takes seconds in the database, so the
// (small) name list is kept in server memory and searched there; it reloads in the background every 6 hours.
import { createClient } from "@supabase/supabase-js";
import { mockUniverse } from "./mock";

export interface StockInfo {
  symbol: string;
  name: string;
  country: string | null;
  currency: string | null;
  score_total: number | null;
}
interface Entry extends StockInfo { market_cap_usd: number | null; is_primary_listing?: boolean | null }

const COLS = "symbol,name,country,currency,score_total";
const TTL = 6 * 60 * 60_000;
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const db = () => createClient(url!, key!, { auth: { persistSession: false } });

let cached: { at: number; rows: Entry[] } | null = null;
let inflight: Promise<Entry[]> | null = null;

/** Primary listings first, then largest first. */
const rank = (a: Entry, b: Entry) =>
  Number(b.is_primary_listing !== false) - Number(a.is_primary_listing !== false) || (b.market_cap_usd ?? 0) - (a.market_cap_usd ?? 0);

async function load(): Promise<Entry[]> {
  if (!url || !key) return (mockUniverse() as Entry[]).slice().sort(rank);
  const sb = db();
  const { count, error } = await sb.from("stocks").select("symbol", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  const pages = Math.ceil((count ?? 0) / 1000); // PostgREST returns at most 1000 rows per request
  const rows: Entry[] = [];
  for (let p = 0; p < pages; p += 6) {
    const batch = await Promise.all(Array.from({ length: Math.min(6, pages - p) }, async (_, i) => {
      const from = (p + i) * 1000;
      const r = await sb.from("stocks").select(`${COLS},market_cap_usd,is_primary_listing`).order("symbol").range(from, from + 999);
      if (r.error) throw new Error(r.error.message);
      return r.data as Entry[];
    }));
    rows.push(...batch.flat());
  }
  return rows.sort(rank);
}

export async function getDirectory(): Promise<Entry[]> {
  if (cached && Date.now() - cached.at < TTL) return cached.rows;
  inflight ??= load().then((rows) => { cached = { at: Date.now(), rows }; return rows; }).finally(() => { inflight = null; });
  if (!cached) return inflight;
  inflight.catch(() => {}); // stale list is fine while the new one loads
  return cached.rows;
}

/** Best matches first: exact symbol, symbol prefix, a word in the name starting with the text, then anywhere. */
export function searchDirectory<T extends StockInfo>(rows: readonly T[], query: string, limit = 50): T[] {
  const q = query.trim().toLowerCase();
  if (!q) return rows.slice(0, limit);
  const tiers: T[][] = [[], [], [], []];
  for (const r of rows) {
    const symbol = r.symbol.toLowerCase(), name = r.name.toLowerCase();
    const tier = symbol === q || symbol.split(".")[0] === q ? 0 : symbol.startsWith(q) ? 1
      : name.startsWith(q) || name.includes(` ${q}`) ? 2 : name.includes(q) || symbol.includes(q) ? 3 : -1;
    if (tier >= 0 && tiers[tier].length < limit) tiers[tier].push(r);
  }
  return tiers.flat().slice(0, limit);
}

const pick = ({ symbol, name, country, currency, score_total }: StockInfo): StockInfo => ({ symbol, name, country, currency, score_total });

export const searchStocks = async (query: string) => searchDirectory(await getDirectory(), query).map(pick);

export async function stocksBySymbol(symbols: string[]): Promise<StockInfo[]> {
  if (!symbols.length) return [];
  if (!url || !key) return (await getDirectory()).filter((r) => symbols.includes(r.symbol)).map(pick);
  const { data, error } = await db().from("stocks").select(COLS).in("symbol", symbols);
  if (error) throw new Error(error.message);
  return data as StockInfo[];
}
