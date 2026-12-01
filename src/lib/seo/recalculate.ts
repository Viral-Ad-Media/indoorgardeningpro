import { eq, ne } from "drizzle-orm";
import { db } from "../../db";
import { posts } from "../../db/schema";
import { site } from "../site";
import { analyzeSeo } from "./analyze";

/**
 * Recompute and store the cached score for every post (Rank Math SEO > Analyzer > Recalculate).
 * Kept free of "server-only" so the seed script can call it too.
 */
export async function recalculateAllScores() {
  const all = await db.select().from(posts).where(ne(posts.status, "trash"));
  const kw = (k: string | null) => (k ?? "").split(",")[0].trim();
  for (const p of all) {
    const others = all.filter((o) => o.id !== p.id && o.type === "post").map((o) => kw(o.focusKeyword)).filter(Boolean);
    const r = analyzeSeo({ ...p, otherKeywords: others, siteUrl: site.url });
    await db.update(posts).set({ seoScore: p.focusKeyword ? r.score : null }).where(eq(posts.id, p.id));
  }
  return all.length;
}
