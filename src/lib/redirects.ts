import { eq, sql } from "drizzle-orm";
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

type Rule = { id: number; destination: string; statusCode: number };
let cache: { at: number; map: Map<string, Rule> } | null = null;
// The middleware runs in its own module instance, so a save in the admin cannot clear
// this cache directly. Keep it short: changes go live within about 10 seconds.
const TTL = 10_000;

/** Enabled redirects keyed by source, cached for 10 seconds per server instance. */
export async function redirectMap() {
  if (cache && Date.now() - cache.at < TTL) return cache.map;
  const rows = await db
    .select({ id: redirects.id, source: redirects.source, destination: redirects.destination, statusCode: redirects.statusCode })
    .from(redirects)
    .where(eq(redirects.enabled, true));
  cache = { at: Date.now(), map: new Map(rows.map((r) => [r.source, r])) };
  return cache.map;
}

export function clearRedirectCache() {
  cache = null;
}

export async function recordHit(id: number) {
  await db.update(redirects).set({ hits: sql`${redirects.hits} + 1`, lastHitAt: new Date() }).where(eq(redirects.id, id));
}
