import { connection } from "next/server";
import { marketWatchUrl } from "@/lib/market-watch";

// Redirect instead of a hard-coded link, so the address can change with an env var and no rebuild.
export async function GET() {
  await connection();
  const url = marketWatchUrl();
  return url ? Response.redirect(url, 307) : new Response("Market Watch isn't deployed. Set MARKET_WATCH_URL.", { status: 404 });
}
