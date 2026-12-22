"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { StockInfo } from "@/lib/directory";
import { QuoteStore } from "@/lib/quote-store";
import type { QuotePatch } from "@/lib/quotes";
import { useLive } from "@/lib/use-live";
import { setWatchlist, toggleWatched, useWatchlist } from "@/lib/watchlist";
import { StockDrawer } from "../StockDrawer";
import { btn } from "../ui";
import { StockPicker } from "./StockPicker";
import { WatchTable } from "./WatchTable";

const NONE: readonly string[] = [];

/** Streams quotes for the watchlist straight into the store. Returns whether the connection is up. */
function useQuoteStream(store: QuoteStore, symbols: readonly string[]) {
  const [status, setStatus] = useState<"connecting" | "live" | "offline">("connecting");
  const key = symbols.join(",");
  useEffect(() => {
    store.keepOnly(key ? key.split(",") : []);
    if (!key) return;
    let es: EventSource | undefined;
    // short delay: ticking several stocks in a row opens one connection, not one each
    const t = setTimeout(() => {
      es = new EventSource(`/api/live?full=1&symbols=${encodeURIComponent(key)}`);
      es.addEventListener("hello", () => setStatus("live"));
      es.addEventListener("quote", (e) => { const [symbol, patch] = JSON.parse((e as MessageEvent).data) as [string, QuotePatch]; store.apply(symbol, patch); });
      es.onerror = () => setStatus("offline"); // EventSource reconnects by itself; "hello" flips it back
    }, 300);
    return () => { clearTimeout(t); es?.close(); };
  }, [store, key]);
  return status;
}

export function MarketWatchApp() {
  const watchlist = useWatchlist();
  const symbols = watchlist ?? NONE;
  const [store] = useState(() => new QuoteStore());
  const status = useQuoteStream(store, symbols);
  const [info, setInfo] = useState<ReadonlyMap<string, StockInfo>>(new Map());
  const [selected, setSelected] = useState<string | null>(null);
  const drawerSymbols = useMemo(() => (selected ? [selected] : []), [selected]);
  const { prices } = useLive(drawerSymbols);

  const remember = useCallback((stocks: StockInfo[]) => setInfo((m) => new Map([...m, ...stocks.map((s) => [s.symbol, s] as const)])), []);
  const missing = symbols.filter((s) => !info.has(s)).join(",");
  useEffect(() => {
    if (!missing) return;
    const ctl = new AbortController();
    fetch(`/api/watch?symbols=${encodeURIComponent(missing)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((found: StockInfo[]) => { if (found.length) remember(found); })
      .catch(() => {});
    return () => ctl.abort();
  }, [missing, remember]);

  const toggle = useCallback((s: StockInfo) => { remember([s]); toggleWatched(s.symbol); }, [remember]);
  const remove = useCallback((s: string) => toggleWatched(s), []);
  const close = useCallback(() => setSelected(null), []);
  const dot = status === "live" ? "animate-pulse bg-emerald-400" : status === "offline" ? "bg-red-400" : "bg-zinc-500";

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-white/[0.06] px-4 py-2.5">
        <Link href="/" className={btn}>←<span className="ml-1.5 hidden sm:inline">Screener</span></Link>
        <h1 className="text-[15px] font-semibold tracking-tight text-zinc-50">Market Watch</h1>
        <span role="status" className="ml-auto flex items-center gap-1.5 text-xs text-zinc-400">
          <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
          {status === "live" ? "Live" : status === "offline" ? "Reconnecting…" : "Connecting…"}
        </span>
      </header>
      <main className="flex min-h-0 flex-1 flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
          <span className="text-sm font-medium text-zinc-300">Select stocks</span>
          <StockPicker selected={symbols} onToggle={toggle} onRemove={remove} onClear={() => setWatchlist([])} />
        </div>
        {watchlist === null ? <div className="skeleton h-96 w-full" />
          : symbols.length ? <WatchTable store={store} symbols={symbols} info={info} onOpen={setSelected} onRemove={remove} />
          : <p className="rounded-xl border border-dashed border-white/10 py-16 text-center text-sm text-zinc-500">No stocks selected. Pick a few above to start watching them.</p>}
        <p className="text-[11px] text-zinc-600">Prices from Yahoo Finance, checked every few seconds. Yahoo may delay some exchanges by about 15 minutes. Each price is in the stock&apos;s own currency.</p>
      </main>
      <StockDrawer symbol={selected} live={prices} onClose={close} />
    </div>
  );
}
