import { describe, expect, it, vi } from "vitest";
import { searchDirectory, type StockInfo } from "@/lib/directory";
import { QuoteStore } from "@/lib/quote-store";
import { diffQuote, toQuote } from "@/lib/quotes";
import { parseSymbols } from "@/lib/symbols";
import { nextSort, sortSymbols } from "@/lib/watch-sort";

describe("quotes", () => {
  it("maps Yahoo fields, skips missing values and names the session", () => {
    expect(toQuote({ regularMarketPrice: 10.123456, regularMarketChange: null, regularMarketVolume: 5, marketState: "REGULAR" }))
      .toEqual({ price: 10.1235, volume: 5, session: "Open" });
    expect(toQuote({ marketState: "POSTPOST" })).toEqual({ session: "Closed" });
  });
  it("sends everything first, then only what changed", () => {
    expect(diffQuote(undefined, { price: 1, volume: 2 })).toEqual({ price: 1, volume: 2 });
    expect(diffQuote({ price: 1, volume: 2 }, { price: 1, volume: 3 })).toEqual({ volume: 3 });
    expect(diffQuote({ price: 1 }, { price: 1 })).toBeNull();
  });
});

describe("QuoteStore", () => {
  it("wakes only the field that changed, once per frame", () => {
    const frames: (() => void)[] = [];
    const store = new QuoteStore((f) => frames.push(f));
    store.apply("A", { price: 1, volume: 1 });
    const [price, volume, other] = [vi.fn(), vi.fn(), vi.fn()];
    store.subscribe("A", "price", price);
    store.subscribe("A", "volume", volume);
    store.subscribe("B", "price", other);
    store.apply("A", { price: 2, volume: 1 });
    store.apply("A", { price: 3 });
    expect(frames).toHaveLength(1);
    frames[0]();
    expect(price).toHaveBeenCalledTimes(1);
    expect(store.get("A", "price")).toBe(3);
    expect(volume).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
  });
  it("forgets removed stocks", () => {
    const store = new QuoteStore(() => {});
    store.apply("A", { price: 1 });
    store.apply("B", { price: 1 });
    store.keepOnly(["B"]);
    expect(store.get("A", "price")).toBeUndefined();
    expect(store.get("B", "price")).toBe(1);
  });
});

describe("watchlist helpers", () => {
  it("cleans symbol lists", () => {
    expect(parseSymbols(" AAPL,TCS.NS,AAPL,,<script>,BRK-B", 10)).toEqual(["AAPL", "TCS.NS", "BRK-B"]);
    expect(parseSymbols("A,B,C", 2)).toEqual(["A", "B"]);
    expect(parseSymbols(null, 2)).toEqual([]);
  });
  it("ranks search results: exact, prefix, word, anywhere", () => {
    const s = (symbol: string, name: string): StockInfo => ({ symbol, name, country: null, currency: null, score_total: null });
    const rows = [s("X", "Catatas"), s("Y", "The Tata Group"), s("TATASTEEL.NS", "Tata Steel"), s("TATA.L", "Something"), s("Z", "Other")];
    expect(searchDirectory(rows, "tata").map((r) => r.symbol)).toEqual(["TATA.L", "TATASTEEL.NS", "Y", "X"]);
    expect(searchDirectory(rows, "", 2)).toHaveLength(2);
  });
  it("sorts by a live value with unknown prices last, and cycles back to the original order", () => {
    const store = new QuoteStore(() => {});
    store.apply("A", { price: 1 });
    store.apply("B", { price: 2 });
    const first = nextSort(null, "price"), second = nextSort(first, "price");
    expect(sortSymbols(["N", "A", "B"], first, store)).toEqual(["B", "A", "N"]);
    expect(sortSymbols(["N", "A", "B"], second, store)).toEqual(["A", "B", "N"]);
    expect(nextSort(second, "price")).toBeNull();
  });
});
