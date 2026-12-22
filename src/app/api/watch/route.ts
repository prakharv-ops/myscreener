import { getDirectory, searchStocks, stocksBySymbol } from "@/lib/directory";
import { MAX_WATCH, parseSymbols } from "@/lib/symbols";

// GET /api/watch?q=tata            -> up to 50 matching stocks (largest companies when q is empty)
// GET /api/watch?symbols=AAPL,...  -> names for the stocks on a watchlist
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  try {
    if (params.has("symbols")) {
      void getDirectory().catch(() => {}); // the page just opened: get the search list ready for the picker
      return Response.json(await stocksBySymbol(parseSymbols(params.get("symbols"), MAX_WATCH)));
    }
    return Response.json(await searchStocks((params.get("q") ?? "").slice(0, 60)));
  } catch (e) {
    return Response.json({ error: (e as Error).message }, { status: 500 });
  }
}
