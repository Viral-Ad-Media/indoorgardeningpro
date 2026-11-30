import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { affiliateProducts, AFFILIATE_LAYOUTS, categories, options, posts, postTags, redirects, tags } from "@/db/schema";
import { slugify } from "@/lib/markdown";

export const EXPORT_KINDS = ["posts", "pages", "categories", "tags", "products", "redirects", "settings"] as const;
export type ExportKind = (typeof EXPORT_KINDS)[number];

/* eslint-disable @typescript-eslint/no-unused-vars -- destructuring drops internal ids from the export */
/** Builds the JSON export (Tools > Export). Media files are referenced by URL, not embedded. */
export async function buildExport(kinds: ExportKind[]) {
  const want = new Set(kinds);
  const out: Record<string, unknown> = { generator: "indoorgardeningpro-admin", version: 1, exportedAt: new Date().toISOString() };
  const cats = await db.select().from(categories);
  if (want.has("categories")) out.categories = cats.map(({ id: _id, ...c }) => c);
  if (want.has("tags")) out.tags = (await db.select().from(tags)).map(({ id: _id, ...t }) => t);
  if (want.has("posts") || want.has("pages")) {
    const types = [want.has("posts") && "post", want.has("pages") && "page"].filter(Boolean) as ("post" | "page")[];
    const rows = await db.select().from(posts).where(inArray(posts.type, types));
    const pt = await db.select({ postId: postTags.postId, slug: tags.slug }).from(postTags).innerJoin(tags, eq(tags.id, postTags.tagId));
    out.posts = rows.map(({ id, categoryId, authorId: _a, seoScore: _s, ...p }) => ({
      ...p,
      category: cats.find((c) => c.id === categoryId)?.slug ?? null,
      tags: pt.filter((t) => t.postId === id).map((t) => t.slug),
    }));
  }
  if (want.has("products")) out.products = (await db.select().from(affiliateProducts)).map(({ id: _id, ...p }) => p);
  if (want.has("redirects")) out.redirects = (await db.select().from(redirects)).map(({ id: _id, hits: _h, lastHitAt: _l, ...r }) => r);
  if (want.has("settings")) out.settings = Object.fromEntries((await db.select().from(options)).map((o) => [o.name, o.value]));
  return out;
}

type Report = { created: number; updated: number; skipped: number; notes: string[] };
const s = (v: unknown, max = 100_000) => (typeof v === "string" ? v.slice(0, max) : v == null ? "" : String(v).slice(0, max));
const date = (v: unknown) => {
  const d = v ? new Date(String(v)) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

async function ensureCategory(slug: string, name?: string) {
  const sl = slugify(slug);
  if (!sl) return null;
  const [row] = await db.select({ id: categories.id }).from(categories).where(eq(categories.slug, sl));
  if (row) return row.id;
  const [c] = await db.insert(categories).values({ slug: sl, name: name || slug }).returning({ id: categories.id });
  return c.id;
}

async function ensureTag(slug: string, name?: string) {
  const sl = slugify(slug);
  if (!sl) return null;
  const [row] = await db.select({ id: tags.id }).from(tags).where(eq(tags.slug, sl));
  if (row) return row.id;
  const [t] = await db.insert(tags).values({ slug: sl, name: name || slug }).returning({ id: tags.id });
  return t.id;
}

type PostIn = {
  type: "post" | "page";
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  status: "draft" | "pending" | "published" | "trash";
  publishedAt: Date | null;
  featuredImage?: string | null;
  featuredImageAlt?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  focusKeyword?: string | null;
  canonicalUrl?: string | null;
  noindex?: boolean;
  showToc?: boolean;
  category?: { slug: string; name?: string } | null;
  tags?: { slug: string; name?: string }[];
};

async function upsertPost(p: PostIn, overwrite: boolean, authorId: string, r: Report) {
  const slug = slugify(p.slug || p.title);
  if (!slug || !p.title) return void r.skipped++;
  const [existing] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug));
  if (existing && !overwrite) return void r.skipped++;
  const categoryId = p.category ? await ensureCategory(p.category.slug, p.category.name) : null;
  const values = {
    type: p.type,
    slug,
    title: p.title.slice(0, 300),
    excerpt: p.excerpt,
    body: p.body,
    status: p.status,
    publishedAt: p.status === "published" ? (p.publishedAt ?? new Date()) : p.publishedAt,
    featuredImage: p.featuredImage || null,
    featuredImageAlt: p.featuredImageAlt || null,
    seoTitle: p.seoTitle || null,
    seoDescription: p.seoDescription || null,
    focusKeyword: p.focusKeyword || null,
    canonicalUrl: p.canonicalUrl || null,
    noindex: Boolean(p.noindex),
    showToc: p.showToc ?? true,
    categoryId,
    updatedAt: new Date(),
  };
  let id: number;
  if (existing) {
    await db.update(posts).set(values).where(eq(posts.id, existing.id));
    id = existing.id;
    r.updated++;
  } else {
    const [row] = await db.insert(posts).values({ ...values, authorId }).returning({ id: posts.id });
    id = row.id;
    r.created++;
  }
  if (p.tags?.length) {
    await db.delete(postTags).where(eq(postTags.postId, id));
    const ids = (await Promise.all(p.tags.map((t) => ensureTag(t.slug, t.name)))).filter((x): x is number => x != null);
    if (ids.length) await db.insert(postTags).values([...new Set(ids)].map((tagId) => ({ postId: id, tagId }))).onConflictDoNothing();
  }
}

const STATUS = (v: unknown): PostIn["status"] => {
  const x = s(v);
  if (x === "publish" || x === "published") return "published";
  if (x === "pending" || x === "trash") return x;
  return "draft";
};

/** Imports this site's own JSON export. */
export async function importJson(data: Record<string, unknown>, overwrite: boolean, authorId: string): Promise<Report> {
  const r: Report = { created: 0, updated: 0, skipped: 0, notes: [] };
  const arr = (k: string) => (Array.isArray(data[k]) ? (data[k] as Record<string, unknown>[]) : []);
  for (const c of arr("categories")) {
    const sl = slugify(s(c.slug) || s(c.name));
    if (!sl) continue;
    await db
      .insert(categories)
      .values({ slug: sl, name: s(c.name, 200) || sl, description: s(c.description, 2000), image: c.image ? s(c.image) : null })
      .onConflictDoUpdate({ target: categories.slug, set: overwrite ? { name: s(c.name, 200) || sl, description: s(c.description, 2000) } : { slug: sl } });
  }
  for (const t of arr("tags")) await ensureTag(s(t.slug) || s(t.name), s(t.name, 200));
  for (const p of arr("posts")) {
    await upsertPost(
      {
        type: p.type === "page" ? "page" : "post",
        slug: s(p.slug),
        title: s(p.title, 300),
        excerpt: s(p.excerpt, 2000),
        body: s(p.body),
        status: STATUS(p.status),
        publishedAt: date(p.publishedAt),
        featuredImage: p.featuredImage ? s(p.featuredImage) : null,
        featuredImageAlt: p.featuredImageAlt ? s(p.featuredImageAlt) : null,
        seoTitle: p.seoTitle ? s(p.seoTitle, 200) : null,
        seoDescription: p.seoDescription ? s(p.seoDescription, 400) : null,
        focusKeyword: p.focusKeyword ? s(p.focusKeyword, 300) : null,
        canonicalUrl: p.canonicalUrl ? s(p.canonicalUrl) : null,
        noindex: Boolean(p.noindex),
        showToc: p.showToc !== false,
        category: p.category ? { slug: s(p.category) } : null,
        tags: Array.isArray(p.tags) ? p.tags.map((t) => ({ slug: s(t) })) : [],
      },
      overwrite,
      authorId,
      r,
    );
  }
  for (const p of arr("products")) {
    const name = s(p.name, 200);
    const url = s(p.url, 1000);
    if (!name || !/^https?:\/\//.test(url)) continue;
    const [existing] = await db.select({ id: affiliateProducts.id }).from(affiliateProducts).where(eq(affiliateProducts.name, name));
    const layout = (AFFILIATE_LAYOUTS as readonly string[]).includes(s(p.layout)) ? (s(p.layout) as (typeof AFFILIATE_LAYOUTS)[number]) : "card";
    const accent = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(s(p.accentColor)) ? s(p.accentColor) : null;
    const values = {
      name,
      url,
      image: p.image ? s(p.image) : null,
      imageAlt: s(p.imageAlt, 300),
      buttonText: s(p.buttonText, 60) || "Check price",
      price: s(p.price, 60),
      badge: s(p.badge, 60),
      rating: typeof p.rating === "number" ? p.rating : null,
      description: s(p.description, 4000),
      pros: Array.isArray(p.pros) ? p.pros.map((x) => s(x, 300)) : [],
      cons: Array.isArray(p.cons) ? p.cons.map((x) => s(x, 300)) : [],
      layout,
      accentColor: accent,
    };
    if (existing && overwrite) await db.update(affiliateProducts).set({ ...values, updatedAt: new Date() }).where(eq(affiliateProducts.id, existing.id));
    else if (!existing) await db.insert(affiliateProducts).values(values);
  }
  for (const x of arr("redirects")) {
    const source = s(x.source, 500);
    if (!source.startsWith("/")) continue;
    const values = { source, destination: s(x.destination, 1000), statusCode: Number(x.statusCode) || 301, enabled: x.enabled !== false };
    await db.insert(redirects).values(values).onConflictDoUpdate({ target: redirects.source, set: overwrite ? values : { source } });
  }
  if (data.settings && typeof data.settings === "object") {
    for (const [name, value] of Object.entries(data.settings as Record<string, unknown>)) {
      if (!overwrite) {
        const [row] = await db.select().from(options).where(eq(options.name, name));
        if (row) continue;
      }
      await db.insert(options).values({ name, value: s(value) }).onConflictDoUpdate({ target: options.name, set: { value: s(value) } });
    }
    r.notes.push("Settings imported.");
  }
  return r;
}

/* ---------- WordPress WXR (Tools > Export in WordPress) ---------- */

function cdata(x: string) {
  const m = x.match(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/);
  return (m ? m[1] : x.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&amp;/g, "&")).trim();
}
function tag(block: string, name: string) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`));
  return m ? cdata(m[1]) : "";
}

/** Removes Gutenberg block comments; the HTML that remains renders as-is in Markdown. */
function cleanWpHtml(html: string) {
  return html.replace(/<!--\s*\/?wp:[\s\S]*?-->/g, "").replace(/\n{3,}/g, "\n\n").trim();
}

export async function importWxr(xml: string, overwrite: boolean, authorId: string): Promise<Report> {
  const r: Report = { created: 0, updated: 0, skipped: 0, notes: [] };
  const attachments = new Map<string, string>();
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  for (const it of items) if (tag(it, "wp:post_type") === "attachment") attachments.set(tag(it, "wp:post_id"), tag(it, "wp:attachment_url"));

  for (const it of items) {
    const type = tag(it, "wp:post_type");
    if (type !== "post" && type !== "page") continue;
    const meta = new Map<string, string>();
    for (const pm of it.match(/<wp:postmeta>[\s\S]*?<\/wp:postmeta>/g) ?? []) meta.set(tag(pm, "wp:meta_key"), tag(pm, "wp:meta_value"));
    const cats: { slug: string; name: string }[] = [];
    const tgs: { slug: string; name: string }[] = [];
    for (const m of it.matchAll(/<category domain="(category|post_tag)" nicename="([^"]*)">([\s\S]*?)<\/category>/g)) {
      (m[1] === "category" ? cats : tgs).push({ slug: decodeURIComponent(m[2]), name: cdata(m[3]) });
    }
    const robots = meta.get("rank_math_robots") ?? "";
    await upsertPost(
      {
        type,
        slug: tag(it, "wp:post_name") || tag(it, "title"),
        title: tag(it, "title"),
        excerpt: tag(it, "excerpt:encoded"),
        body: cleanWpHtml(tag(it, "content:encoded")),
        status: STATUS(tag(it, "wp:status")),
        publishedAt: date(tag(it, "wp:post_date_gmt") ? `${tag(it, "wp:post_date_gmt")}Z` : tag(it, "pubDate")),
        featuredImage: attachments.get(meta.get("_thumbnail_id") ?? "") ?? null,
        seoTitle: meta.get("rank_math_title") || null,
        seoDescription: meta.get("rank_math_description") || null,
        focusKeyword: meta.get("rank_math_focus_keyword") || null,
        canonicalUrl: meta.get("rank_math_canonical_url") || null,
        noindex: robots.includes("noindex"),
        category: cats[0] ?? null,
        tags: tgs,
      },
      overwrite,
      authorId,
      r,
    );
  }
  if (attachments.size) r.notes.push(`${attachments.size} attachments are linked by their original URL. Upload them to the Media Library to host them here.`);
  return r;
}
