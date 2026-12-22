import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { proxy } from "@/proxy";

const status = async (path: string) => (await proxy(new NextRequest(`http://localhost${path}`))).status;

describe("site access", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("is open by default, even when a password is set", async () => {
    vi.stubEnv("APP_PASSWORD", "pw");
    for (const p of ["/", "/watchlist", "/api/screens", "/market-watch"]) expect(await status(p)).toBe(200);
  });
  it("locks everything but the public pages with REQUIRE_LOGIN=true", async () => {
    vi.stubEnv("REQUIRE_LOGIN", "true");
    vi.stubEnv("APP_PASSWORD", "pw");
    expect(await status("/")).toBe(307);
    expect(await status("/api/screens")).toBe(401);
    expect(await status("/market-watch/api/stocks")).toBe(200);
  });
  it("refuses to run locked without a password", async () => {
    vi.stubEnv("REQUIRE_LOGIN", "true");
    vi.stubEnv("APP_PASSWORD", "");
    expect(await status("/")).toBe(503);
    expect(await status("/api/health")).toBe(200);
  });
});
