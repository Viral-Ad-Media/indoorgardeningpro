/**
 * Loads the categories and the Markdown articles/pages in /content into the database.
 * Safe to run more than once: rows are upserted by slug.
 *
 *   npm run db:seed
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { eq, sql } from "drizzle-orm";
import { db } from "../src/db";
import { categories, media, posts, postTags, tags } from "../src/db/schema";
import { slugify } from "../src/lib/markdown";
import { recalculateAllScores } from "../src/lib/seo/recalculate";

const CATEGORIES = [
  {
    slug: "plant-guide",
    name: "Plant Guide",
    description: "Which plants to grow indoors, from easy houseplants and flowers to herbs, vegetables and terrarium plants.",
    image: "/uploads/2022/04/houseplant-care.jpg",
    sortOrder: 1,
  },
  {
    slug: "plant-care",
    name: "Plant Care",
    description: "Watering, light, humidity, soil, feeding, repotting and pest control, explained simply.",
    image: "/uploads/2022/04/plant-care.jpg",
    sortOrder: 2,
  },
  {
    slug: "green-house",
    name: "Greenhouse & Hydroponics",
    description: "Indoor greenhouses, hydroponic systems and other setups for growing more food and flowers at home.",
    image: "/uploads/2022/04/greenhouse-garden.jpg",
    sortOrder: 3,
  },
];

async function main() {
  for (const c of CATEGORIES) {
    await db
      .insert(categories)
      .values(c)
      .onConflictDoUpdate({
        target: categories.slug,
        set: { name: c.name, description: c.description, image: c.image, sortOrder: c.sortOrder },
      });
  }
  const catRows = await db.select().from(categories);
  const catId = new Map(catRows.map((c) => [c.slug, c.id]));

  const dir = path.join(process.cwd(), "content");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md"));
  for (const file of files) {
    const { data, content } = matter(fs.readFileSync(path.join(dir, file), "utf8"));
    const slug = file.replace(/\.md$/, "");
    const type: "post" | "page" = data.type === "page" ? "page" : "post";
    const publishedAt = data.date ? new Date(data.date) : new Date();
    const image = data.image as string | undefined;
    if (image && !fs.existsSync(path.join(process.cwd(), "public", image))) {
      throw new Error(`${file}: image ${image} not found in /public`);
    }
    const row = {
      type,
      slug,
      title: String(data.title),
      excerpt: String(data.excerpt ?? ""),
      body: content.trim(),
      featuredImage: image ?? null,
      featuredImageAlt: data.imageAlt ?? null,
      categoryId: data.category ? (catId.get(data.category) ?? null) : null,
      seoTitle: data.seoTitle ?? null,
      seoDescription: data.seoDescription ?? null,
      // rank_math_focus_keyword: "primary, secondary"
      focusKeyword: data.focusKeyword ? String(data.focusKeyword) : null,
      showToc: data.toc !== false,
      status: "published" as const,
      publishedAt,
      updatedAt: data.updated ? new Date(data.updated) : publishedAt,
    };
    if (data.category && !row.categoryId) throw new Error(`${file}: unknown category ${data.category}`);
    const [saved] = await db
      .insert(posts)
      .values(row)
      .onConflictDoUpdate({
        target: posts.slug,
        set: { ...row, updatedAt: sql`excluded.updated_at` },
      })
      .returning({ id: posts.id });
    const tagNames: string[] = Array.isArray(data.tags) ? data.tags.map(String) : [];
    if (tagNames.length) {
      await db.delete(postTags).where(eq(postTags.postId, saved.id));
      for (const name of tagNames) {
        const [t] = await db
          .insert(tags)
          .values({ slug: slugify(name), name })
          .onConflictDoUpdate({ target: tags.slug, set: { name } })
          .returning({ id: tags.id });
        await db.insert(postTags).values({ postId: saved.id, tagId: t.id }).onConflictDoNothing();
      }
    }
    console.log(`  ${type.padEnd(4)} /${slug}/`);
  }
  // Register the images that ship in /public/uploads in the Media Library,
  // so they can be picked in the editor. The files stay where they are.
  const uploads = path.join(process.cwd(), "public", "uploads");
  const types: Record<string, string> = { ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };
  const walk = (dir: string): string[] =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  let registered = 0;
  for (const file of fs.existsSync(uploads) ? walk(uploads) : []) {
    const mimeType = types[path.extname(file).toLowerCase()];
    if (!mimeType) continue;
    const rel = `/${path.relative(path.join(process.cwd(), "public"), file).split(path.sep).join("/")}`;
    const name = path.basename(file);
    const title = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ");
    const res = await db
      .insert(media)
      .values({ filename: name, path: rel, mimeType, size: fs.statSync(file).size, title, alt: "", caption: "" })
      .onConflictDoNothing({ target: media.path })
      .returning({ id: media.id });
    registered += res.length;
  }
  console.log(`Registered ${registered} new files from /public/uploads in the Media Library.`);

  const scored = await recalculateAllScores();
  console.log(`Scored ${scored} items with the Rank Math rules.`);
  console.log(`Seeded ${CATEGORIES.length} topics and ${files.length} articles/pages.`);
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
