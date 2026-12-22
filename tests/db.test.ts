import { describe, expect, it, vi } from "vitest";
import { isRepeatable, retryingFetch } from "../scripts/lib/db.mjs";

const upsert = { method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" } };
const ok = () => new Response(null, { status: 201 });
const drop = () => Promise.reject(new TypeError("fetch failed"));

describe("database write retries", () => {
  it("only treats writes that can be sent twice as repeatable", () => {
    expect(isRepeatable(upsert)).toBe(true);
    expect(isRepeatable({ method: "PATCH" })).toBe(true);
    expect(isRepeatable({ method: "POST" })).toBe(false); // plain insert
    expect(isRepeatable()).toBe(false); // reads: supabase-js retries those itself
  });

  it("recovers from a dropped connection and a gateway error", async () => {
    const base = vi.fn<typeof fetch>().mockImplementationOnce(drop).mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(ok());
    expect((await retryingFetch(base, 4, 0)("http://db", upsert)).status).toBe(201);
    expect(base).toHaveBeenCalledTimes(3);
  });

  it("gives up after the last try, and never repeats a plain insert", async () => {
    const base = vi.fn<typeof fetch>().mockImplementation(drop);
    await expect(retryingFetch(base, 3, 0)("http://db", upsert)).rejects.toThrow("fetch failed");
    expect(base).toHaveBeenCalledTimes(3);
    base.mockClear();
    await expect(retryingFetch(base, 3, 0)("http://db", { method: "POST" })).rejects.toThrow();
    expect(base).toHaveBeenCalledTimes(1);
  });

  it("returns real database errors without retrying", async () => {
    const base = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 400 }));
    expect((await retryingFetch(base, 3, 0)("http://db", upsert)).status).toBe(400);
    expect(base).toHaveBeenCalledTimes(1);
  });
});
