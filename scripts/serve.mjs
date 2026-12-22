// Runs the whole product as one unit: the screener (Next.js) on PORT, plus the Market Watch server (NestJS +
// WebSockets) on an internal port that Next forwards /market-watch to. If either stops, both stop, so the host restarts them.
// Usage: node scripts/serve.mjs [--dev]
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";

const dev = process.argv.includes("--dev");
const server = "market-watch/backend/dist/main.js";
if (!existsSync(server)) {
  console.error("Market Watch isn't built yet. Run: npm run build:market-watch");
  process.exit(1);
}
// The simulator gets no database keys or passwords: it doesn't need them.
const { PATH, STOCK_COUNT = "50", TICK_INTERVAL_MS = "500" } = process.env;
const children = [
  spawn(process.execPath, [server], { stdio: "inherit", env: { PATH, STOCK_COUNT, TICK_INTERVAL_MS, NODE_ENV: "production", PORT: "4100" } }),
  spawn(process.execPath, ["node_modules/next/dist/bin/next", dev ? "dev" : "start", "-H", dev ? "localhost" : "0.0.0.0", "-p", process.env.PORT ?? "3000"], { stdio: "inherit" }),
];
let stopping = false;
const stop = (code) => {
  if (stopping) return;
  stopping = true;
  process.exitCode = code;
  children.forEach((c) => c.kill());
};
for (const c of children) c.on("exit", (code) => stop(code || 1));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => stop(0));
