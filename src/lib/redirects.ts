import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { permanentRedirect, redirect } from "next/navigation";
import { db } from "@/db";
import { redirects } from "@/db/schema";

/** Normalise a source path: leading slash, trailing slash, no host, no query. */
export function normalizeSource(input: string) {
  let s = input.trim();
  try {
    if (/^https?:\/\//i.test(s)) s = new URL(s).pathname;
  } catch {
    /* keep as typed */
  }
  s = s.split("?")[0].split("#")[0];
  if (!s.startsWith("/")) s = `/${s}`;
  if (!s.endsWith("/") && !/\.[a-z0-9]+$/i.test(s)) s = `${s}/`;
  return s.toLowerCase();
}

/**
 * Rank Math SEO > Redirections. Looked up only when a URL would otherwise 404,
 * so normal page views never touch the redirects table and no middleware runs.
 * Permanent rules are sent as 308 and temporary ones as 307, which search
 * engines treat the same as 301 and 302.
 */
export async function applyRedirect(path: string) {
  let rule: { id: number; destination: string; statusCode: number } | undefined;
  try {
    [rule] = await db
      .select({ id: redirects.id, destination: redirects.destination, statusCode: redirects.statusCode })
      .from(redirects)
      .where(and(eq(redirects.source, normalizeSource(decodeURIComponent(path))), eq(redirects.enabled, true)))
      .limit(1);
  } catch (err) {
    // A missing table or a database hiccup must not turn a 404 into a 500.
    console.warn(`[redirects] lookup failed: ${err instanceof Error ? err.message : String(err)}`);
    return;
  }
  if (!rule?.destination) return;
  await db
    .update(redirects)
    .set({ hits: sql`${redirects.hits} + 1`, lastHitAt: new Date() })
    .where(eq(redirects.id, rule.id))
    .catch(() => {});
  if (rule.statusCode === 302 || rule.statusCode === 307) redirect(rule.destination);
  permanentRedirect(rule.destination);
}
