import { hub, type Tick } from "@/lib/live";
import type { QuotePatch } from "@/lib/quotes";
import { MAX_WATCH, parseSymbols } from "@/lib/symbols";

// GET /api/live?symbols=AAPL,MSFT,... -> Server-Sent Events: `hello` once, then `tick` per price change.
// With &full=1 it sends `quote` events instead: every field once, then only the fields that changed.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const full = params.get("full") === "1";
  const symbols = new Set(parseSymbols(params.get("symbols"), full ? MAX_WATCH : 80));
  if (!symbols.size) return new Response("symbols required", { status: 400 });

  const enc = new TextEncoder();
  let cleanup = () => {};
  const stream = new ReadableStream({
    start(controller) {
      const write = (s: string) => { try { controller.enqueue(enc.encode(s)); } catch { cleanup(); } };
      const event = (name: string, data: unknown) => write(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`);
      const client = full
        ? { symbols, sendQuote: (symbol: string, patch: QuotePatch) => event("quote", [symbol, patch]) }
        : { symbols, send: (t: Tick) => event("tick", t) };
      write(`event: hello\ndata: ${JSON.stringify({ mode: hub.mode, symbols: symbols.size })}\n\n`);
      hub.add(client);
      const ping = setInterval(() => write(": ping\n\n"), 15000);
      cleanup = () => {
        clearInterval(ping);
        hub.remove(client);
        try { controller.close(); } catch { /* already closed */ }
      };
      request.signal.addEventListener("abort", () => cleanup());
    },
    cancel() { cleanup(); },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive" },
  });
}
