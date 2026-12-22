import type { QuoteStore } from "./quote-store";
import type { NumericField } from "./quotes";

export type SortKey = "symbol" | NumericField;
export interface WatchSort { key: SortKey; dir: "asc" | "desc" }

/** Click cycle: numbers start high-to-low, symbols A-Z; a third click returns to the order stocks were added. */
export function nextSort(current: WatchSort | null, key: SortKey): WatchSort | null {
  const first = key === "symbol" ? "asc" : "desc";
  if (current?.key !== key) return { key, dir: first };
  return current.dir === first ? { key, dir: first === "asc" ? "desc" : "asc" } : null;
}

export function sortSymbols(symbols: readonly string[], sort: WatchSort | null, store: Pick<QuoteStore, "get">): readonly string[] {
  if (!sort) return symbols;
  const sign = sort.dir === "asc" ? 1 : -1;
  const { key } = sort;
  if (key === "symbol") return [...symbols].sort((a, b) => sign * a.localeCompare(b));
  return [...symbols].sort((a, b) => {
    const x = store.get(a, key), y = store.get(b, key);
    if (x === undefined || y === undefined) return x === y ? 0 : x === undefined ? 1 : -1; // no quote yet: last
    return sign * (x - y) || a.localeCompare(b);
  });
}
