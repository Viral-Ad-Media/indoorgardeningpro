"use server";
import { and, desc, eq, inArray, lt, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { posts, redirects, revisions, type Post, type PostStatus } from "@/db/schema";
import { addPostTags, recalculateAllScores, scorePost, setPostTags } from "@/lib/admin/posts";
import { slugify } from "@/lib/markdown";
import { can } from "@/lib/roles";
import { requireCap, type AdminSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";

const optionalId = z.coerce.number().int().positive().optional().or(z.literal("").transform(() => undefined));

const PostInput = z.object({
  type: z.enum(["post", "page"]),
  title: z.string().trim().min(1, "Add a title").max(200),
  slug: z.string().trim().max(120).optional(),
  excerpt: z.string().trim().max(600).default(""),
  body: z.string().max(400_000).default(""),
  featuredImage: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Featured image: use a /uploads/ or /media/ path or an https URL")
    .default(""),
  featuredImageAlt: z.string().trim().max(200).default(""),
  categoryId: optionalId,
  tags: z.string().max(2000).default(""),
  intent: z.enum(["draft", "pending", "publish", "update"]),
  status: z.enum(["draft", "pending", "published"]).optional(),
  publishedAt: z.string().optional(),
  seoTitle: z.string().trim().max(120).default(""),
  seoDescription: z.string().trim().max(300).default(""),
  focusKeyword: z.string().trim().max(300).default(""),
  canonicalUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\//.test(v) || v.startsWith("/"), "Canonical URL must be a full URL or a path")
    .default(""),
  noindex: z.string().optional(),
  showToc: z.string().optional(),
});

export type SaveState =
  | { error?: string; failed?: string[]; score?: number }
  | undefined;

function canEdit(session: AdminSession, post: Pick<Post, "authorId" | "type">) {
  if (post.type === "page") return can(session.user, "edit_pages");
  return post.authorId === session.user.id || can(session.user, "edit_others_posts");
}

async function snapshot(post: Post, authorId: string, autosave = false) {
  const meta = {
    slug: post.slug,
    seoTitle: post.seoTitle,
    seoDescription: post.seoDescription,
    focusKeyword: post.focusKeyword,
    featuredImage: post.featuredImage,
    featuredImageAlt: post.featuredImageAlt,
    status: post.status,
  };
  await db.insert(revisions).values({ postId: post.id, autosave, title: post.title, excerpt: post.excerpt, body: post.body, meta, authorId });
  // Keep the 30 most recent revisions per post.
  const keep = await db
    .select({ id: revisions.id })
    .from(revisions)
    .where(and(eq(revisions.postId, post.id), eq(revisions.autosave, false)))
    .orderBy(desc(revisions.createdAt))
    .limit(1)
    .offset(29);
  if (keep[0]) {
    await db
      .delete(revisions)
      .where(and(eq(revisions.postId, post.id), eq(revisions.autosave, false), lt(revisions.id, keep[0].id)));
  }
}

export async function savePost(id: number | null, _prev: SaveState, formData: FormData): Promise<SaveState> {
  const session = await requireCap("edit_posts");
  const parsed = PostInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" ") };
  const v = parsed.data;
  if (v.type === "page" && !can(session.user, "edit_pages")) return { error: "Sorry, you are not allowed to edit pages." };

  let existing: Post | undefined;
  if (id) {
    [existing] = await db.select().from(posts).where(eq(posts.id, id));
    if (!existing) return { error: "This item no longer exists." };
    if (!canEdit(session, existing)) return { error: "Sorry, you are not allowed to edit this item." };
  }

  const slug = slugify(v.slug || v.title);
  if (!slug) return { error: "The URL slug is empty." };

  // Status from the button that was pressed (WordPress's Save Draft / Publish / Update).
  let status: PostStatus =
    v.intent === "draft" ? "draft" : v.intent === "pending" ? "pending" : v.intent === "publish" ? "published" : (v.status ?? existing?.status ?? "draft");
  if (status === "trash") status = "draft";
  const mayPublish = can(session.user, "publish_posts") && (v.type === "post" || can(session.user, "edit_pages"));
  if (status === "published" && !mayPublish) status = "pending";

  const values = {
    type: v.type,
    title: v.title,
    slug,
    excerpt: v.excerpt,
    body: v.body,
    featuredImage: v.featuredImage || null,
    featuredImageAlt: v.featuredImageAlt || null,
    categoryId: v.type === "post" ? (v.categoryId ?? null) : null,
    seoTitle: v.seoTitle || null,
    seoDescription: v.seoDescription || null,
    focusKeyword: v.focusKeyword || null,
    canonicalUrl: v.canonicalUrl || null,
    noindex: v.noindex === "on",
    showToc: v.showToc === "on",
  };

  // Rank Math style score and the publish gate.
  const seo = await scorePost({ ...values, type: v.type }, id);
  const settings = await getSettings();
  const failed = seo.checks.filter((c) => c.status === "fail").map((c) => c.message);
  let warning: string | undefined;
  if (status === "published" && v.type === "post" && settings.seoEnforcement !== "off" && (!seo.keyword || seo.score < settings.seoMinScore)) {
    const why = seo.keyword
      ? `The SEO score is ${seo.score}/100; posts need ${settings.seoMinScore} or more to be published.`
      : "Set a focus keyword before publishing.";
    if (settings.seoEnforcement === "block") {
      if (existing?.status === "published") {
        return { error: `Update not published. ${why} Your changes are kept in the editor; fix the items below and update again.`, failed, score: seo.score };
      }
      status = existing?.status === "pending" ? "pending" : "draft";
      warning = `Saved as ${status === "pending" ? "pending review" : "a draft"}. ${why}`;
    } else {
      warning = `Published with a low SEO score. ${why}`;
    }
  }

  let publishedAt = existing?.publishedAt ?? null;
  if (v.publishedAt) {
    const d = new Date(v.publishedAt);
    if (!Number.isNaN(d.getTime())) publishedAt = d;
  }
  if (status === "published" && !publishedAt) publishedAt = new Date();

  const row = { ...values, status, publishedAt, seoScore: seo.keyword ? seo.score : null, updatedAt: new Date() };
  let saved: Post;
  try {
    if (existing) {
      [saved] = await db.update(posts).set(row).where(eq(posts.id, existing.id)).returning();
    } else {
      [saved] = await db.insert(posts).values({ ...row, authorId: session.user.id }).returning();
    }
  } catch (e) {
    if (String(e).includes("posts_slug_unique") || String((e as { cause?: unknown }).cause ?? "").includes("posts_slug_unique")) {
      return { error: `The URL /${slug}/ is already used by another post or page.` };
    }
    throw e;
  }

  if (v.type === "post") await setPostTags(saved.id, v.tags.split(","));
  await snapshot(saved, session.user.id);

  // Like WordPress, keep the old URL working when a published item's slug changes.
  if (existing && existing.status === "published" && existing.slug !== saved.slug) {
    const from = `/${existing.slug}/`;
    const to = `/${saved.slug}/`;
    await db.delete(redirects).where(eq(redirects.source, to)); // the new URL must not redirect away
    await db
      .insert(redirects)
      .values({ source: from, destination: to, statusCode: 301 })
      .onConflictDoUpdate({ target: redirects.source, set: { destination: to, enabled: true } });
    revalidatePath(from);
  }
  await db.delete(revisions).where(and(eq(revisions.postId, saved.id), eq(revisions.autosave, true)));

  revalidatePath("/", "layout");
  const base = v.type === "page" ? "/admin/pages" : "/admin/posts";
  const message = warning
    ? `warn:${warning}`
    : status === "published"
      ? existing?.status === "published"
        ? "updated"
        : "published"
      : status === "pending"
        ? "pending"
        : "draft";
  redirect(`${base}/${saved.id}/?message=${encodeURIComponent(message)}`);
}

/** Autosave: one autosave revision per post, replaced each time. */
export async function autosavePost(id: number, data: { title: string; excerpt: string; body: string; meta: Record<string, unknown> }) {
  const session = await requireCap("edit_posts");
  const [post] = await db.select().from(posts).where(eq(posts.id, id));
  if (!post || !canEdit(session, post)) return { ok: false };
  await db.delete(revisions).where(and(eq(revisions.postId, id), eq(revisions.autosave, true)));
  await db.insert(revisions).values({
    postId: id,
    autosave: true,
    title: data.title.slice(0, 200) || post.title,
    excerpt: data.excerpt.slice(0, 600),
    body: data.body.slice(0, 400_000),
    meta: data.meta,
    authorId: session.user.id,
  });
  return { ok: true, at: new Date().toISOString() };
}

export async function restoreRevision(revisionId: number) {
  const session = await requireCap("edit_posts");
  const [rev] = await db.select().from(revisions).where(eq(revisions.id, revisionId));
  if (!rev) redirect("/admin/");
  const [post] = await db.select().from(posts).where(eq(posts.id, rev.postId));
  if (!post || !canEdit(session, post)) redirect("/admin/");
  await snapshot(post, session.user.id);
  const m = rev.meta as Record<string, string | null>;
  const restored = {
    title: rev.title,
    excerpt: rev.excerpt,
    body: rev.body,
    seoTitle: (m.seoTitle as string | null) ?? post.seoTitle,
    seoDescription: (m.seoDescription as string | null) ?? post.seoDescription,
    focusKeyword: (m.focusKeyword as string | null) ?? post.focusKeyword,
  };
  const seo = await scorePost({ ...post, ...restored }, post.id);
  await db
    .update(posts)
    .set({ ...restored, seoScore: restored.focusKeyword ? seo.score : null, updatedAt: new Date() })
    .where(eq(posts.id, post.id));
  revalidatePath("/", "layout");
  redirect(`/admin/${post.type === "page" ? "pages" : "posts"}/${post.id}/?message=restored`);
}

/* ---------- Trash, restore, delete, bulk ---------- */

async function editableIds(session: AdminSession, ids: number[]) {
  if (!ids.length) return [];
  const rows = await db.select({ id: posts.id, authorId: posts.authorId, type: posts.type }).from(posts).where(inArray(posts.id, ids));
  return rows.filter((r) => canEdit(session, r)).map((r) => r.id);
}

export async function setPostStatus(id: number, status: "trash" | "draft", back: string) {
  const session = await requireCap("edit_posts");
  const ok = await editableIds(session, [id]);
  if (ok.length) await db.update(posts).set({ status, updatedAt: new Date() }).where(eq(posts.id, id));
  revalidatePath("/", "layout");
  redirect(`${back}${back.includes("?") ? "&" : "?"}${status === "trash" ? "trashed" : "untrashed"}=1`);
}

export async function deletePostPermanently(id: number, back: string) {
  const session = await requireCap("edit_posts");
  const ok = await editableIds(session, [id]);
  if (ok.length) await db.delete(posts).where(and(eq(posts.id, id), eq(posts.status, "trash")));
  revalidatePath("/", "layout");
  redirect(`${back}${back.includes("?") ? "&" : "?"}deleted=1`);
}

export async function bulkPosts(formData: FormData) {
  const session = await requireCap("edit_posts");
  const action = String(formData.get("action") || formData.get("action2") || "");
  const back = String(formData.get("back") || "/admin/posts/");
  const ids = await editableIds(
    session,
    formData.getAll("post[]").map(Number).filter((n) => Number.isInteger(n) && n > 0),
  );
  const sep = back.includes("?") ? "&" : "?";
  if (!ids.length || !action || action === "-1") redirect(back);

  if (action === "trash") {
    await db.update(posts).set({ status: "trash", updatedAt: new Date() }).where(inArray(posts.id, ids));
  } else if (action === "untrash") {
    await db.update(posts).set({ status: "draft", updatedAt: new Date() }).where(inArray(posts.id, ids));
  } else if (action === "delete") {
    await db.delete(posts).where(and(inArray(posts.id, ids), eq(posts.status, "trash")));
  } else if (action === "edit") {
    // Bulk Edit: category, tags and status for many posts at once.
    const cat = String(formData.get("bulk_category") ?? "");
    const tagNames = String(formData.get("bulk_tags") ?? "").split(",");
    const status = String(formData.get("bulk_status") ?? "");
    if (cat === "none") await db.update(posts).set({ categoryId: null }).where(inArray(posts.id, ids));
    else if (Number(cat) > 0) await db.update(posts).set({ categoryId: Number(cat) }).where(inArray(posts.id, ids));
    if (tagNames.some((t) => t.trim())) await addPostTags(ids, tagNames);
    if (status === "draft" || status === "pending") {
      await db.update(posts).set({ status, updatedAt: new Date() }).where(inArray(posts.id, ids));
    } else if (status === "published" && can(session.user, "publish_posts")) {
      // Only posts that pass the SEO gate are published.
      const settings = await getSettings();
      const rows = await db.select().from(posts).where(inArray(posts.id, ids));
      for (const p of rows) {
        const passes =
          p.type === "page" || settings.seoEnforcement !== "block" || (p.seoScore ?? 0) >= settings.seoMinScore;
        if (passes) {
          await db
            .update(posts)
            .set({ status: "published", publishedAt: p.publishedAt ?? new Date(), updatedAt: new Date() })
            .where(eq(posts.id, p.id));
        }
      }
    }
  }
  revalidatePath("/", "layout");
  redirect(`${back}${sep}bulk=${action}&n=${ids.length}`);
}

export async function emptyTrash(type: "post" | "page") {
  await requireCap("edit_others_posts");
  await db.delete(posts).where(and(eq(posts.type, type), eq(posts.status, "trash")));
  revalidatePath("/", "layout");
  redirect(`/admin/${type === "page" ? "pages" : "posts"}/?deleted=all`);
}

/** Dashboard Quick Draft. */
export async function quickDraft(formData: FormData) {
  const session = await requireCap("edit_posts");
  const title = String(formData.get("title") ?? "").trim() || "(no title)";
  const body = String(formData.get("content") ?? "");
  let slug = slugify(title) || "draft";
  const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug));
  if (clash) slug = `${slug}-${Date.now().toString(36)}`;
  await db.insert(posts).values({ type: "post", title, slug, body, status: "draft", authorId: session.user.id });
  revalidatePath("/admin/");
  redirect("/admin/?drafted=1");
}

export async function recalculateScores() {
  await requireCap("edit_others_posts");
  const n = await recalculateAllScores();
  revalidatePath("/admin/", "layout");
  redirect(`/admin/seo/?recalculated=${n}`);
}

/** Used by the editor's "keyword not used before" check. */
export async function slugAvailable(slug: string, id: number | null) {
  await requireCap("edit_posts");
  const s = slugify(slug);
  const [row] = await db
    .select({ id: posts.id })
    .from(posts)
    .where(and(eq(posts.slug, s), id ? ne(posts.id, id) : sql`true`));
  return { slug: s, available: !row };
}
