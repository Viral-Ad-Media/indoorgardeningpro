import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, ne, or, sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { categories, posts, postTags, tags, user, type PostStatus } from "@/db/schema";
import { slugify } from "@/lib/markdown";
import { analyzeSeo, type SeoInput } from "@/lib/seo/analyze";
import { site } from "@/lib/site";

export type ListParams = {
  type: "post" | "page";
  status?: string;
  s?: string;
  cat?: string;
  tag?: string;
  m?: string; // yyyymm
  author?: string;
  orderby?: string;
  order?: string;
  paged?: string;
  authorOnly?: string; // restrict to this user's posts (authors/contributors)
};

export const PER_PAGE = 20;

export async function statusCounts(type: "post" | "page", authorOnly?: string) {
  const rows = await db
    .select({ status: posts.status, n: count() })
    .from(posts)
    .where(and(eq(posts.type, type), authorOnly ? eq(posts.authorId, authorOnly) : undefined))
    .groupBy(posts.status);
  const map: Record<string, number> = { draft: 0, pending: 0, published: 0, trash: 0 };
  for (const r of rows) map[r.status] = r.n;
  return { ...map, all: map.draft + map.pending + map.published } as Record<PostStatus | "all", number>;
}

export async function listAdminPosts(p: ListParams) {
  const where: (SQL | undefined)[] = [eq(posts.type, p.type)];
  if (p.status && p.status !== "all") where.push(eq(posts.status, p.status as PostStatus));
  else where.push(ne(posts.status, "trash"));
  if (p.s) where.push(or(ilike(posts.title, `%${p.s}%`), ilike(posts.body, `%${p.s}%`)));
  if (p.cat && Number(p.cat)) where.push(eq(posts.categoryId, Number(p.cat)));
  if (p.tag) {
    where.push(
      inArray(
        posts.id,
        db.select({ id: postTags.postId }).from(postTags).innerJoin(tags, eq(tags.id, postTags.tagId)).where(eq(tags.slug, p.tag)),
      ),
    );
  }
  if (p.m && /^\d{6}$/.test(p.m)) {
    where.push(sql`to_char(coalesce(${posts.publishedAt}, ${posts.createdAt}), 'YYYYMM') = ${p.m}`);
  }
  if (p.author) where.push(eq(posts.authorId, p.author));
  if (p.authorOnly) where.push(eq(posts.authorId, p.authorOnly));
  const filter = and(...where);

  const dir = p.order === "asc" ? asc : desc;
  const orderBy =
    p.orderby === "title"
      ? [dir(posts.title)]
      : p.orderby === "seo"
        ? [dir(sql`coalesce(${posts.seoScore}, -1)`)]
        : [dir(sql`coalesce(${posts.publishedAt}, ${posts.updatedAt})`)];
  const page = Math.max(1, Number(p.paged) || 1);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        id: posts.id,
        title: posts.title,
        slug: posts.slug,
        type: posts.type,
        status: posts.status,
        publishedAt: posts.publishedAt,
        updatedAt: posts.updatedAt,
        seoScore: posts.seoScore,
        focusKeyword: posts.focusKeyword,
        noindex: posts.noindex,
        authorId: posts.authorId,
        authorName: user.name,
        categoryId: posts.categoryId,
        categoryName: categories.name,
      })
      .from(posts)
      .leftJoin(user, eq(user.id, posts.authorId))
      .leftJoin(categories, eq(categories.id, posts.categoryId))
      .where(filter)
      .orderBy(...orderBy)
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ total: count() }).from(posts).where(filter),
  ]);

  const ids = rows.map((r) => r.id);
  const tagRows = ids.length
    ? await db
        .select({ postId: postTags.postId, name: tags.name, slug: tags.slug })
        .from(postTags)
        .innerJoin(tags, eq(tags.id, postTags.tagId))
        .where(inArray(postTags.postId, ids))
        .orderBy(tags.name)
    : [];
  return {
    rows: rows.map((r) => ({ ...r, tags: tagRows.filter((t) => t.postId === r.id) })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PER_PAGE)),
  };
}

export async function postMonths(type: "post" | "page") {
  const rows = await db.execute<{ m: string }>(
    sql`select distinct to_char(coalesce(published_at, created_at), 'YYYYMM') as m from posts where type = ${type} order by m desc`,
  );
  return (rows as unknown as { rows?: { m: string }[] }).rows ?? (rows as unknown as { m: string }[]);
}

export async function postTagNames(postId: number) {
  const rows = await db
    .select({ name: tags.name })
    .from(postTags)
    .innerJoin(tags, eq(tags.id, postTags.tagId))
    .where(eq(postTags.postId, postId))
    .orderBy(tags.name);
  return rows.map((r) => r.name);
}

export async function popularTags(limit = 20) {
  return db
    .select({ name: tags.name, n: count(postTags.postId) })
    .from(tags)
    .leftJoin(postTags, eq(postTags.tagId, tags.id))
    .groupBy(tags.id)
    .orderBy(desc(count(postTags.postId)), tags.name)
    .limit(limit);
}

/** Create missing tags by name and set them as the post's tags. */
export async function setPostTags(postId: number, names: string[]) {
  const clean = [...new Map(names.map((n) => n.trim()).filter(Boolean).map((n) => [slugify(n), n])).entries()].filter(([s]) => s);
  await db.delete(postTags).where(eq(postTags.postId, postId));
  if (!clean.length) return;
  await addPostTags([postId], clean.map(([, n]) => n));
}

export async function addPostTags(postIds: number[], names: string[]) {
  const clean = [...new Map(names.map((n) => n.trim()).filter(Boolean).map((n) => [slugify(n), n])).entries()].filter(([s]) => s);
  if (!clean.length || !postIds.length) return;
  for (const [slug, name] of clean) {
    await db.insert(tags).values({ slug, name }).onConflictDoNothing({ target: tags.slug });
  }
  const tagRows = await db.select({ id: tags.id }).from(tags).where(inArray(tags.slug, clean.map(([s]) => s)));
  const values = postIds.flatMap((postId) => tagRows.map((t) => ({ postId, tagId: t.id })));
  await db.insert(postTags).values(values).onConflictDoNothing();
}

/** Primary focus keywords used by other posts, for Rank Math's "keyword not used before". */
export async function otherFocusKeywords(excludeId?: number | null) {
  const rows = await db
    .select({ k: posts.focusKeyword })
    .from(posts)
    .where(and(eq(posts.type, "post"), ne(posts.status, "trash"), excludeId ? ne(posts.id, excludeId) : undefined));
  return rows.map((r) => (r.k ?? "").split(",")[0].trim()).filter(Boolean);
}

export async function scorePost(input: Omit<SeoInput, "otherKeywords" | "siteUrl">, id?: number | null) {
  return analyzeSeo({ ...input, otherKeywords: await otherFocusKeywords(id), siteUrl: site.url });
}

/** Recompute and store the cached score for every post (Rank Math SEO > Analyzer > Recalculate). */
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
