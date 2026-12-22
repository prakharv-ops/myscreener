import type { Metadata } from "next";
import { WatchlistApp } from "@/components/watchlist/WatchlistApp";

export const metadata: Metadata = { title: "My Watchlist — MyScreener" };

export default function WatchlistPage() {
  return <WatchlistApp />;
}
