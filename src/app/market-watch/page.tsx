import type { Metadata } from "next";
import { MarketWatchApp } from "@/components/market-watch/MarketWatchApp";

export const metadata: Metadata = { title: "Market Watch — MyScreener" };

export default function MarketWatchPage() {
  return <MarketWatchApp />;
}
