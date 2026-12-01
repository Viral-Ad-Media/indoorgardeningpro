/**
 * Rank Math style SEO audit of every article.
 *
 *   npm run seo:audit             # audit the Markdown files in content/
 *   npm run seo:audit -- --db     # audit what is in the database
 *   npm run seo:audit -- --verbose
 *
 * Exits with code 1 if any published article scores below the threshold (80),
 * so it can run in CI.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { analyzeSeo, type SeoInput } from "../src/lib/seo/analyze";

const THRESHOLD = Number(process.env.SEO_MIN_SCORE ?? 80);
const verbose = process.argv.includes("--verbose");

type Item = SeoInput & { status: string };

async function fromFiles(): Promise<Item[]> {
  const dir = path.join(process.cwd(), "content");
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(dir, f), "utf8"));
      return {
        type: data.type === "page" ? "page" : "post",
        slug: f.replace(/\.md$/, ""),
        title: String(data.title),
        seoTitle: data.seoTitle,
        seoDescription: data.seoDescription,
        excerpt: data.excerpt,
        focusKeyword: data.focusKeyword,
        body: content,
        featuredImage: data.image,
        featuredImageAlt: data.imageAlt,
        status: "published",
      } satisfies Item;
    });
}

async function fromDb(): Promise<Item[]> {
  const { db } = await import("../src/db");
  const { posts } = await import("../src/db/schema");
  const rows = await db.select().from(posts);
  return rows.map((r) => ({ ...r, body: r.body, status: r.status }));
}

async function main() {
  const items = process.argv.includes("--db") ? await fromDb() : await fromFiles();
  const keywordOf = (i: Item) => (i.focusKeyword ?? "").split(",")[0].trim().toLowerCase();
  let failing = 0;
  const rows = items
    .filter((i) => i.type === "post")
    .map((i) => {
      const others = items.filter((o) => o !== i && o.type === "post").map(keywordOf).filter(Boolean);
      const r = analyzeSeo({ ...i, otherKeywords: others });
      if (i.status === "published" && r.score < THRESHOLD) failing++;
      return { i, r };
    })
    .sort((a, b) => a.r.score - b.r.score);

  for (const { i, r } of rows) {
    const mark = r.score >= THRESHOLD ? "PASS" : "FAIL";
    console.log(`${mark} ${String(r.score).padStart(3)}  /${i.slug}/  [${r.keyword || "no keyword"}]  ${r.stats.words} words, density ${r.stats.density}%`);
    const bad = r.checks.filter((c) => c.status !== "pass");
    const badPipe = r.pipeline.filter((p) => !p.passed);
    if (verbose || r.score < THRESHOLD) {
      for (const c of bad) console.log(`        ${c.status === "warn" ? "~" : "x"} ${c.message}`);
      if (verbose) for (const p of badPipe) console.log(`        · pipeline: ${p.label}${p.detail ? ` (${p.detail})` : ""}`);
    }
  }
  const avg = rows.length ? Math.round(rows.reduce((n, x) => n + x.r.score, 0) / rows.length) : 0;
  console.log(`\n${rows.length} articles, average score ${avg}, ${failing} below ${THRESHOLD}.`);
  process.exit(failing ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
