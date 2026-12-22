"use client";
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore } from "react";
import type { StockInfo } from "@/lib/directory";
import type { QuoteStore } from "@/lib/quote-store";
import type { NumericField, QuoteField } from "@/lib/quotes";
import { nextSort, sortSymbols, type SortKey, type WatchSort } from "@/lib/watch-sort";

const two = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const price = (v: number) => two.format(v);
const signed = (v: number) => `${v > 0 ? "+" : v < 0 ? "-" : ""}${two.format(Math.abs(v))}`;
const volume = (v: number) => (v >= 1e9 ? `${(v / 1e9).toFixed(1)}B` : v >= 1e6 ? `${(v / 1e6).toFixed(1)}M` : v >= 1e3 ? `${(v / 1e3).toFixed(1)}K` : String(v));

interface Column { field: NumericField; header: string; format: (v: number) => string; trend?: boolean }
const LTP: Column = { field: "price", header: "LTP", format: price };
const COLUMNS: Column[] = [
  { field: "changePct", header: "Change %", format: (v) => `${signed(v)}%`, trend: true },
  { field: "change", header: "Change", format: signed, trend: true },
  { field: "dayHigh", header: "Day High", format: price },
  { field: "dayLow", header: "Day Low", format: price },
  { field: "volume", header: "Volume", format: volume },
  { field: "high52", header: "52W High", format: price },
  { field: "low52", header: "52W Low", format: price },
  { field: "open", header: "Open", format: price },
  { field: "prevClose", header: "Prev. Close", format: price },
];

// The first three columns stay put while the rest scroll sideways; each `left` is the sum of the widths before it.
const FIXED = {
  symbol: "sticky left-0 w-[104px] min-w-[104px] sm:w-[150px] sm:min-w-[150px]",
  name: "sticky left-[104px] w-[92px] min-w-[92px] sm:left-[150px] sm:w-[220px] sm:min-w-[220px]",
  ltp: "sticky left-[196px] w-[84px] min-w-[84px] sm:left-[370px] sm:w-[120px] sm:min-w-[120px] border-r border-r-white/10",
};
const cell = "border-b border-b-white/[0.05] px-2 py-2.5 sm:px-3";
const fixedCell = `${cell} z-10 bg-zinc-950 group-hover:bg-zinc-900`;
const headCell = "sticky top-0 z-20 border-b border-b-white/10 bg-zinc-900 px-2 py-2.5 text-xs font-medium text-zinc-400 sm:px-3";

/** Subscribes to one field of one stock, as the text shown: if the text stays the same, nothing re-renders. */
function useQuoteText<F extends QuoteField>(store: QuoteStore, symbol: string, field: F, format: (v: never) => string) {
  const subscribe = useCallback((notify: () => void) => store.subscribe(symbol, field, notify), [store, symbol, field]);
  const read = () => { const v = store.get(symbol, field); return v === undefined ? undefined : format(v as never); };
  return useSyncExternalStore(subscribe, read, () => undefined);
}

/** The only part of the table that re-renders when a price moves. */
const QuoteCell = memo(function QuoteCell({ store, symbol, column, className = cell }: { store: QuoteStore; symbol: string; column: Column; className?: string }) {
  const text = useQuoteText(store, symbol, column.field, column.format);
  const ref = useRef<HTMLTableCellElement>(null);
  const before = useRef<number | undefined>(undefined);

  // tint a moved price green or red for a moment, without any React state
  useEffect(() => {
    if (column.field !== "price") return;
    const now = store.get(symbol, "price"), old = before.current;
    before.current = now;
    if (old === undefined || now === undefined || old === now || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tint = now > old ? "rgb(52 211 153 / 0.3)" : "rgb(248 113 113 / 0.3)";
    ref.current?.animate([{ boxShadow: `inset 0 0 0 100px ${tint}` }, { boxShadow: "inset 0 0 0 100px transparent" }], { duration: 900, easing: "ease-out" });
  }, [store, symbol, column, text]);

  const tone = !column.trend || !text ? "text-zinc-200" : text.startsWith("+") ? "text-emerald-400" : text.startsWith("-") ? "text-red-400" : "text-zinc-400";
  return (
    <td ref={ref} className={`${className} whitespace-nowrap text-right tabular-nums ${tone} ${column.field === "price" ? "font-semibold" : ""}`}>
      {column.field === "changePct" && text && /^[+-]/.test(text) && <span className="mr-1 text-[9px]" aria-hidden="true">{text[0] === "+" ? "▲" : "▼"}</span>}
      {text ?? <span className="text-zinc-600">–</span>}
    </td>
  );
});

const text = (v: string) => v;
const SessionCell = memo(function SessionCell({ store, symbol }: { store: QuoteStore; symbol: string }) {
  const session = useQuoteText(store, symbol, "session", text);
  return (
    <td className={`${cell} whitespace-nowrap text-xs text-zinc-400`}>
      {session ? <><span className={`mr-1.5 inline-block h-1.5 w-1.5 rounded-full ${session === "Open" ? "bg-emerald-400" : session === "Closed" ? "bg-zinc-600" : "bg-amber-400"}`} />{session}</> : "–"}
    </td>
  );
});

interface RowProps { store: QuoteStore; symbol: string; info?: StockInfo; onOpen: (s: string) => void; onRemove: (s: string) => void }
/** Renders once per stock; prices go straight to the cells. */
const Row = memo(function Row({ store, symbol, info, onOpen, onRemove }: RowProps) {
  return (
    <tr data-symbol={symbol} className="group hover:bg-zinc-900">
      <th scope="row" className={`${fixedCell} ${FIXED.symbol} text-left`}>
        <button onClick={() => onOpen(symbol)} className="max-w-full break-all text-left text-xs font-semibold text-zinc-50 hover:text-amber-300 sm:text-sm" title="Open details">{symbol}</button>
      </th>
      <td className={`${fixedCell} ${FIXED.name}`}>
        {/* fixed width: long text would otherwise stretch the column under the LTP column */}
        <div className="w-[76px] sm:w-[196px]">
          <div className="line-clamp-2 break-words text-xs text-zinc-200 sm:text-sm">{info?.name ?? "…"}</div>
          <div className="truncate text-[11px] text-zinc-500">{info && [info.currency, info.country].filter(Boolean).join(" · ")}</div>
        </div>
      </td>
      <QuoteCell store={store} symbol={symbol} column={LTP} className={`${fixedCell} ${FIXED.ltp} text-xs sm:text-sm`} />
      {COLUMNS.map((c) => <QuoteCell key={c.field} store={store} symbol={symbol} column={c} />)}
      <SessionCell store={store} symbol={symbol} />
      <td className={`${cell} text-right tabular-nums text-zinc-200`}>{info?.score_total?.toFixed(1) ?? "–"}</td>
      <td className={`${cell} text-right`}>
        <button onClick={() => onRemove(symbol)} aria-label={`Remove ${symbol}`} title="Remove" className="rounded-md px-1.5 py-0.5 text-zinc-500 transition-colors hover:bg-white/10 hover:text-red-300">✕</button>
      </td>
    </tr>
  );
});

/** Rows sorted by a live value are re-ranked at most once a second, so they don't jump around while being read. */
function useRowOrder(store: QuoteStore, symbols: readonly string[], sort: WatchSort | null) {
  const [version, rerank] = useReducer((n: number) => n + 1, 0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` signals that prices changed the ranking
  const order = useMemo(() => sortSymbols(symbols, sort, store), [store, symbols, sort, version]);
  useEffect(() => {
    if (!sort || sort.key === "symbol") return;
    const timer = setInterval(() => { if (sortSymbols(symbols, sort, store).some((s, i) => s !== order[i])) rerank(); }, 1000);
    return () => clearInterval(timer);
  }, [store, symbols, sort, order]);
  return order;
}

interface TableProps { store: QuoteStore; symbols: readonly string[]; info: ReadonlyMap<string, StockInfo>; onOpen: (s: string) => void; onRemove: (s: string) => void }
export function WatchTable({ store, symbols, info, onOpen, onRemove }: TableProps) {
  const [sort, setSort] = useState<WatchSort | null>(null);
  const order = useRowOrder(store, symbols, sort);

  const header = (key: SortKey, label: string, className: string, left = false) => (
    <th key={key} scope="col" className={className} aria-sort={sort?.key === key ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button onClick={() => setSort((s) => nextSort(s, key))} className={`flex w-full items-center gap-1 whitespace-nowrap hover:text-zinc-100 ${left ? "" : "justify-end"}`}>
        {label}<span className={`text-[9px] ${sort?.key === key ? "text-amber-400" : "text-zinc-600"}`} aria-hidden="true">{sort?.key !== key ? "↕" : sort.dir === "asc" ? "▲" : "▼"}</span>
      </button>
    </th>
  );
  return (
    <div className="min-h-0 overflow-auto overscroll-x-contain rounded-xl border border-white/[0.08]" tabIndex={0} role="region" aria-label="Market prices, scrollable">
      <table className="w-full border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            {header("symbol", "Symbol", `${headCell} ${FIXED.symbol} z-30`, true)}
            <th scope="col" className={`${headCell} ${FIXED.name} z-30 text-left`}>Company</th>
            {header("price", "LTP", `${headCell} ${FIXED.ltp} z-30`)}
            {COLUMNS.map((c) => header(c.field, c.header, headCell))}
            <th scope="col" className={`${headCell} text-left`}>Market</th>
            <th scope="col" className={`${headCell} text-right`} title="Snowflake score">Score</th>
            <th scope="col" className={headCell}><span className="sr-only">Remove</span></th>
          </tr>
        </thead>
        <tbody>
          {order.map((s) => <Row key={s} store={store} symbol={s} info={info.get(s)} onOpen={onOpen} onRemove={onRemove} />)}
        </tbody>
      </table>
    </div>
  );
}
