# Market Watch

A real-time stock watchlist. A NestJS service simulates a moving market and streams price changes over WebSockets; a React client shows them in a hand-built table where **only the cells whose value changed re-render**.

**Live demo: https://web-production-1060c06b.up.railway.app/market-watch** (add `?stats=1` to count cell renders)

React 19 + Vite · NestJS 12 · native WebSockets (`ws`) · TypeScript · no table, state or UI libraries

| Reference design | This app (1536 × 1024) |
|---|---|
| ![reference](docs/reference.png) | ![desktop](docs/desktop.png) |

<img src="docs/mobile.png" width="260" alt="Phone, scrolled sideways"> <img src="docs/mobile-select.png" width="260" alt="Phone, stock picker open">

## Run it

Needs Node 22.12 or newer.

```bash
npm install
npm run dev        # client http://localhost:5173, server http://localhost:4100
```

Or as one production process, with the server also serving the built client:

```bash
npm run build && npm start      # http://localhost:4100
```

| Command | What it does |
|---|---|
| `npm test` | 27 backend + 16 frontend tests |
| `npm run lint` | oxlint |
| `npm run load-test` | 50 concurrent users for 20 s against a running server |
| `npm run load-test -- --clients 500 --symbols 50` | the same, bigger |

To serve the app under a path instead of the root, build with `BASE_PATH=/some/path/`; the live demo runs this way behind a proxy.

Configuration is by environment variable, for example `STOCK_COUNT=500 TICK_INTERVAL_MS=100 npm run dev`. All options and defaults are in [`backend/.env.example`](backend/.env.example). Speed can also be changed while running:

```bash
curl -X PATCH localhost:4100/api/simulation -H 'content-type: application/json' -d '{"tickIntervalMs":100,"updateRatio":1}'
```

## How it works

```mermaid
flowchart LR
  subgraph Backend [NestJS]
    Sim[PriceSimulator<br/>pure price model] --> Engine[MarketEngine<br/>owns the timer]
    Engine -- changed fields --> Bcast[Broadcaster]
    Reg[(SubscriptionRegistry<br/>client ⇄ symbol)] --> Bcast
    GW[MarketGateway] --> Reg
  end
  subgraph Browser
    Sock[MarketSocket] --> Store[(QuoteStore)]
    Store -- one symbol + field --> Cell[QuoteCell]
    Select[StockSelect] --> Sock
  end
  Bcast -- one frame per client per tick --> Sock
  Sock -- subscribe / unsubscribe --> GW
```

The message types live in one file, [`shared/protocol.d.ts`](shared/protocol.d.ts), imported by both sides, so client and server can't disagree about the format.

### Rendering only what changed

1. The server sends **only the fields that changed**, not whole quotes.
2. `QuoteStore` keeps quotes outside React. Each cell subscribes to exactly one `symbol + field` through `useSyncExternalStore`. No table, row or context re-renders on a tick.
3. Cells select the **formatted text**. If volume goes from 12,501,000 to 12,518,000 it still reads `12.5M`, so nothing renders.
4. Updates are merged per animation frame: however fast the server ticks, a cell renders at most once per frame, with the latest value.
5. Rows are memoised, so adding or removing a stock renders only that row. The price flash uses the Web Animations API, and the scroll shadow is a DOM attribute; neither touches React.

**See it yourself:** open the app with [`?stats=1`](http://localhost:5173/?stats=1) for a live render counter. It is also enforced by tests in [`MarketTable.test.tsx`](frontend/src/features/market-table/MarketTable.test.tsx): one changed value = exactly one cell render.

### Serving many users

- **Independent watchlists.** Subscriptions are stored per connection. A second index, symbol → clients, sends each tick straight to interested clients.
- **Work is shared.** A changed stock is serialised once, however many people watch it. Stocks nobody watches are not serialised at all.
- **Slow clients can't hurt anyone.** If a client's unsent backlog passes 256 KB, its ticks are skipped instead of piling up in memory, and it gets a fresh snapshot once it catches up. For prices, the latest value matters, not every step.
- **Dead connections** are found by ping/pong and removed.
- **The client reconnects by itself** with back-off and jitter, then restores its watchlist.

### Results

Measured on an Apple-silicon MacBook, client and server on the same machine:

| Load | Stock updates delivered | Latency p50 / p99 | Leaks between users | Dropped |
|---|---|---|---|---|
| 50 users × ~20 stocks, 500 ms ticks | 769 /s | 0–2 / 1–4 ms (several runs) | 0 | 0 |
| 500 users × ~50 stocks, 250 ms ticks | 37,535 /s | 4 / 8 ms | 0 | 0 |

The load test gives every user a different random watchlist, changes it halfway, and fails if anyone receives a stock they didn't ask for, misses one they did, sees ticks out of order or is disconnected. CI runs it on every push.

In the browser, 50 stocks at 10 ticks per second produced about 990 cell renders per second, against 6,000 if every cell rendered on every tick. No long tasks (over 50 ms) were recorded while scrolling, including with 200 stocks and with the CPU slowed 4×.

## Decisions

| Choice | Why |
|---|---|
| Native WebSockets, not Socket.IO | The browser API is enough here. No extra client bundle or protocol overhead; reconnecting takes about 100 lines and is tested. |
| JSON, not a binary format | About 2 KB/s per user, and readable in browser dev tools. Worth revisiting for thousands of symbols per user. |
| Own store, not Redux/Zustand | One job, about 100 lines, no dependency. Per-field subscriptions are the whole point. |
| A real `<table>` with `position: sticky` | Native scrolling, correct semantics for screen readers, and no JavaScript while scrolling. |
| CSS sized in design pixels × `--u` | The layout keeps the design's proportions at each breakpoint by changing one variable. |

**Scaling further:** one process handles far more than 50 users. Beyond one machine, the simulator would publish ticks to Redis or NATS and several gateway processes would each serve their own clients; `Broadcaster` already depends only on "a tick happened".

## Assumptions

- **Prices are simulated, not real.** The first nine stocks start on the design's exact figures. The other names are real NSE companies with made-up price levels, and any N beyond 50 adds synthetic stocks.
- **The design shows 9 rows but "3 chips +2" (5 stocks).** The table must show exactly what is selected, so nine selected stocks read "+6".
- **The design has an empty, untitled column** after Change %. It is kept on large screens and dropped on phones, where space is scarce.
- **Five columns were added** after 52W Low (Open, Prev. Close, Change, Avg. Price, Turnover). Without them the design fits a desktop screen and there would be nothing to scroll.
- **Row heights in the design vary (57–78 px).** Here rows are an even 63 px, taller when the name wraps. The total card height is the same.
- **Font:** the design doesn't name one. Nunito Sans was the closest open-source match by measured letter widths.
- **Sorting** by a live value re-ranks at most once a second, so rows don't jump while being read. A third click restores selection order.
- The watchlist is remembered per browser. There are no accounts.

## Layout

```
shared/protocol.d.ts        message types used by both sides
backend/src
  config/                   validated environment settings
  market/                   catalog, price model, timer, REST endpoints
  streaming/                gateway, subscriptions, broadcasting, heartbeat
backend/scripts/load-test.ts
frontend/src
  market/                   socket, store, hooks, formatting (no UI)
  features/market-table/    table, cells, columns, sorting
  features/stock-select/    multi-select and saved watchlist
```
