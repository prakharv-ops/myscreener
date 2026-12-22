"use client";
import { type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import type { StockInfo } from "@/lib/directory";
import { MAX_WATCH } from "@/lib/symbols";
import { input } from "../ui";

const CHIPS = 3;
interface Props { selected: readonly string[]; onToggle: (stock: StockInfo) => void; onRemove: (symbol: string) => void; onClear: () => void }

/** Multi-select over the whole stock universe. Keyboard: arrows move, Enter toggles, Escape closes. */
export function StockPicker({ selected, onToggle, onRemove, onClear }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; stocks: StockInfo[]; error?: boolean } | null>(null);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const stocks = result?.stocks ?? [];
  const loading = result?.query !== query;
  const full = selected.length >= MAX_WATCH;

  useEffect(() => {
    if (!open) return;
    const ctl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/watch?q=${encodeURIComponent(query)}`, { signal: ctl.signal })
        .then(async (r) => { if (!r.ok) throw new Error(String(r.status)); setResult({ query, stocks: await r.json() }); setActive(0); })
        .catch(() => { if (!ctl.signal.aborted) setResult({ query, stocks: [], error: true }); });
    }, query ? 150 : 0);
    return () => { clearTimeout(t); ctl.abort(); };
  }, [open, query]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  useEffect(() => { list.current?.children[active]?.scrollIntoView({ block: "nearest" }); }, [active]);

  const choose = (s: StockInfo) => { if (!full || selected.includes(s.symbol)) onToggle(s); };
  const onKey = (e: KeyboardEvent) => {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && stocks.length) setActive((active + (e.key === "ArrowDown" ? 1 : -1) + stocks.length) % stocks.length);
    else if (e.key === "Enter") { if (!loading && stocks[active]) choose(stocks[active]); }
    else if (e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
    else return;
    e.preventDefault();
  };

  return (
    <div ref={root} className="relative w-full sm:w-[520px]">
      <div className={`relative flex h-11 items-center gap-1.5 rounded-lg border bg-white/[0.03] pl-2 pr-9 transition-colors ${open ? "border-amber-400/60" : "border-white/10"}`}>
        {/* covers the field behind the chips, so any empty spot opens the list */}
        <button ref={toggle} type="button" onClick={() => setOpen(!open)} aria-haspopup="listbox" aria-expanded={open} aria-label={`Select stocks, ${selected.length} selected`} className="absolute inset-0 flex items-center justify-end rounded-lg pr-3 text-zinc-400">
          <svg className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} viewBox="0 0 20 20" fill="currentColor"><path d="M5.3 7.3a1 1 0 0 1 1.4 0L10 10.6l3.3-3.3a1 1 0 1 1 1.4 1.4l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 0 1 0-1.4Z" /></svg>
        </button>
        {selected.slice(0, CHIPS).map((s) => (
          <span key={s} className="pointer-events-none relative inline-flex min-w-0 items-center gap-1 rounded-md bg-white/10 py-1 pl-2 pr-1 text-xs text-zinc-100">
            <span className="truncate">{s}</span>
            <button type="button" onClick={() => onRemove(s)} aria-label={`Remove ${s}`} className="pointer-events-auto rounded px-1 text-zinc-400 hover:bg-white/10 hover:text-white">✕</button>
          </span>
        ))}
        {selected.length > CHIPS && <span className="pointer-events-none relative rounded-md bg-white/10 px-2 py-1 text-xs text-zinc-100">+{selected.length - CHIPS}</span>}
        {!selected.length && <span className="pointer-events-none relative text-sm text-zinc-500">Choose stocks…</span>}
      </div>

      {open && (
        <div className="fade-in absolute inset-x-0 top-full z-50 mt-1.5 rounded-xl border border-white/10 bg-zinc-900 p-2 shadow-2xl shadow-black">
          <input autoFocus role="combobox" aria-expanded="true" aria-controls={`${id}-list`} aria-activedescendant={stocks[active] ? `${id}-${active}` : undefined} aria-label="Search stocks" placeholder="Search by symbol or company…" className={input} value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={onKey} />
          <div className="flex items-center justify-between px-1 py-2 text-xs text-zinc-500">
            <span className={full ? "text-amber-300" : ""}>{full ? `Full: ${MAX_WATCH} stocks is the limit` : `${selected.length} selected`}{!query && " · largest companies"}</span>
            <button type="button" onClick={onClear} disabled={!selected.length} className="hover:text-zinc-200 disabled:opacity-40">Clear all</button>
          </div>
          <ul ref={list} id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-label="Stocks" className={`max-h-72 overflow-y-auto transition-opacity ${loading && stocks.length ? "opacity-60" : ""}`}>
            {stocks.map((s, i) => {
              const on = selected.includes(s.symbol);
              return (
                <li key={s.symbol} id={`${id}-${i}`} role="option" aria-selected={on} aria-disabled={full && !on} onClick={() => { setActive(i); choose(s); }} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-2 text-sm hover:bg-white/[0.06] ${i === active ? "bg-white/[0.06]" : ""} ${full && !on ? "opacity-40" : ""}`}>
                  <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${on ? "border-amber-400 bg-amber-400 text-black" : "border-white/20"}`}>{on && "✓"}</span>
                  <span className="w-24 shrink-0 truncate font-medium text-zinc-100">{s.symbol}</span>
                  <span className="min-w-0 flex-1 truncate text-zinc-400">{s.name}</span>
                  <span className="hidden shrink-0 text-xs text-zinc-600 sm:inline">{s.country}</span>
                </li>
              );
            })}
          </ul>
          {!stocks.length && <p className="px-2 py-4 text-center text-sm text-zinc-500">{loading ? "Loading stocks…" : result?.error ? "Couldn't load stocks. Try typing again." : `No stock matches “${query}”`}</p>}
        </div>
      )}
    </div>
  );
}
