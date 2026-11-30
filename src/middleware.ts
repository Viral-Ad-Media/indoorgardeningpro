import { NextResponse, type NextRequest } from "next/server";
import { normalizeSource, recordHit, redirectMap } from "@/lib/redirects";

const SKIP = /^\/(api|admin|sign-in|media|_next|uploads)\//;

/**
 * 1. Redirects managed in Rank Math SEO > Redirections.
 * 2. Pages use trailing slashes (to match the old WordPress URLs), but API
 *    routes must not be redirected, or Better Auth's POST requests break.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (req.method === "GET" && !SKIP.test(pathname) && process.env.DATABASE_URL) {
    try {
      const rule = (await redirectMap()).get(normalizeSource(pathname));
      if (rule) {
        void recordHit(rule.id).catch(() => {});
        if (rule.statusCode === 410) return new NextResponse("Gone", { status: 410 });
        const to = new URL(rule.destination, req.nextUrl);
        if (to.href !== req.nextUrl.href) return NextResponse.redirect(to, rule.statusCode);
      }
    } catch (err) {
      // A database hiccup must never take the site down; fall through.
      console.error("[redirects] lookup failed:", err instanceof Error ? err.message : err);
    }
  }

  if (pathname.startsWith("/api/") || pathname.endsWith("/") || /\.[a-z0-9]+$/i.test(pathname)) {
    return NextResponse.next();
  }
  const url = req.nextUrl.clone();
  url.pathname = `${pathname}/`;
  return NextResponse.redirect(url, 308);
}

export const config = {
  runtime: "nodejs",
  matcher: ["/((?!_next/|uploads/).*)"],
};
