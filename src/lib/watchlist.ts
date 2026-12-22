"use client";
import { useSyncExternalStore } from "react";
import { MAX_WATCH } from "./symbols";

// The Market Watch list, remembered in this browser and shared by every component and tab.
const KEY = "myscreener:watchlist";
const DEFAULTS: readonly string[] = ["AAPL", "NVDA", "MSFT", "RELIANCE.NS", "TCS.NS", "HDFCBANK.NS", "7203.T", "ASML.AS", "HSBA.L"];

let current: readonly string[] | null = null;
const listeners = new Set<() => void>();

function read(): readonly string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (Array.isArray(saved) && saved.every((s) => typeof s === "string")) return saved.slice(0, MAX_WATCH);
  } catch { /* storage blocked or corrupted: use the defaults */ }
  return DEFAULTS;
}
const get = () => (current ??= read());
const notify = () => listeners.forEach((l) => l());
const onStorage = (e: StorageEvent) => { if (e.key === KEY || e.key === null) { current = null; notify(); } };

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.removeEventListener("storage", onStorage);
  };
}

export function setWatchlist(symbols: readonly string[]) {
  current = symbols.slice(0, MAX_WATCH);
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* still works for this visit */ }
  notify();
}
export const toggleWatched = (symbol: string) => {
  const list = get();
  setWatchlist(list.includes(symbol) ? list.filter((s) => s !== symbol) : [...list, symbol]);
};

/** null while the page is still being prepared on the server. */
export const useWatchlist = () => useSyncExternalStore(subscribe, get, () => null);
