import { NextResponse, type NextRequest } from "next/server";
import { loginRequired, SESSION_COOKIE, verifySession } from "@/lib/auth";

// Open to everyone by default. With REQUIRE_LOGIN=true, everything requires a session except the login page/endpoint, the health check, the cron endpoint (which checks its
// own bearer token or session) and Market Watch, a public demo with simulated prices and no access to our data.
const PUBLIC = ["/login", "/api/login", "/api/health", "/api/alerts/run", "/market-watch"];

export async function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (!loginRequired()) return NextResponse.next();
  if (!process.env.APP_PASSWORD && pathname !== "/api/health") {
    return new NextResponse("REQUIRE_LOGIN is on but APP_PASSWORD is not set.", { status: 503 });
  }
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return NextResponse.next();
  if (await verifySession(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "login required" }, { status: 401 });
  const login = new URL("/login", req.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // skip Next's static assets and the favicon
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
