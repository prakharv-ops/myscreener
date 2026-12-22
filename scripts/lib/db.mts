// Supabase client for the refresh scripts. supabase-js retries reads by itself but not writes, so a single dropped
// connection used to end a whole run. Only writes that are safe to send twice are retried (never a plain insert).
import { createClient } from "@supabase/supabase-js";

const BUSY = new Set([502, 503, 504, 520, 521, 522, 523, 524]);
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Updates, deletes and upserts give the same result when repeated; plain inserts could create duplicates. */
export const isRepeatable = (init?: RequestInit) => {
  const method = (init?.method ?? "GET").toUpperCase();
  if (method === "PATCH" || method === "DELETE") return true;
  return method === "POST" && /resolution=(merge|ignore)-duplicates/.test(new Headers(init?.headers).get("prefer") ?? "");
};

/** fetch that repeats safe writes after a network error or a gateway error, waiting longer each time. */
export const retryingFetch = (base: typeof fetch = fetch, tries = 6, delayMs = 1000): typeof fetch => async (input, init) => {
  if (!isRepeatable(init)) return base(input, init);
  for (let attempt = 1; ; attempt++) {
    let reason: string;
    try {
      const res = await base(input, init);
      if (!BUSY.has(res.status) || attempt >= tries) return res;
      reason = `HTTP ${res.status}`;
      await res.body?.cancel();
    } catch (e) {
      if (init?.signal?.aborted || attempt >= tries) throw e;
      reason = (e as Error).message;
    }
    console.log(`database write interrupted (${reason}), retry ${attempt}/${tries - 1}`);
    await wait(delayMs * 2 ** (attempt - 1));
  }
};

export const connect = (url: string, key: string) =>
  createClient(url, key, { auth: { persistSession: false }, global: { fetch: retryingFetch() } });
