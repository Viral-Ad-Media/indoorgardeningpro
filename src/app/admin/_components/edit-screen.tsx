import { and, count, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { affiliateProducts, posts, revisions, user } from "@/db/schema";
import { otherFocusKeywords, popularTags, postTagNames } from "@/lib/admin/posts";
import { getCategories } from "@/lib/content";
import { can } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { site } from "@/lib/site";
import { PostEditor, type EditorPost } from "./post-editor";
import { Notice } from "./ui";

const MESSAGES: Record<string, string> = {
  published: "published.",
  updated: "updated.",
  draft: "draft updated.",
  pending: "submitted for review.",
  restored: "restored to the selected revision.",
};

export async function EditScreen({ type, id, message }: { type: "post" | "page"; id?: number; message?: string }) {
  const session = await requireCap(type === "page" ? "edit_pages" : "edit_posts");
  let post: EditorPost | undefined;
  let lastEditedBy: string | undefined;
  let autosave: { title: string; excerpt: string; body: string; createdAt: string } | null = null;
  let revisionCount = 0;
  let tagNames: string[] = [];

  if (id) {
    const [row] = await db.select().from(posts).where(eq(posts.id, id));
    if (!row) notFound();
    if (row.type !== type) redirect(`/admin/${row.type === "page" ? "pages" : "posts"}/${row.id}/`);
    if (row.type === "post" && row.authorId !== session.user.id && !can(session.user, "edit_others_posts")) {
      redirect("/admin/posts/?denied=1");
    }
    if (row.status === "trash") redirect(`/admin/${type === "page" ? "pages" : "posts"}/?status=trash`);
    post = {
      ...row,
      publishedAt: row.publishedAt?.toISOString() ?? null,
      updatedAt: row.updatedAt.toISOString(),
    };
    const [[auto], [{ n }], [author], tn] = await Promise.all([
      db
        .select()
        .from(revisions)
        .where(and(eq(revisions.postId, id), eq(revisions.autosave, true)))
        .orderBy(desc(revisions.createdAt))
        .limit(1),
      db.select({ n: count() }).from(revisions).where(and(eq(revisions.postId, id), eq(revisions.autosave, false))),
      db
        .select({ name: user.name })
        .from(revisions)
        .innerJoin(user, eq(user.id, revisions.authorId))
        .where(eq(revisions.postId, id))
        .orderBy(desc(revisions.createdAt))
        .limit(1),
      postTagNames(id),
    ]);
    if (auto && auto.createdAt > row.updatedAt && (auto.body !== row.body || auto.title !== row.title)) {
      autosave = { title: auto.title, excerpt: auto.excerpt, body: auto.body, createdAt: auto.createdAt.toISOString() };
    }
    revisionCount = n;
    lastEditedBy = author?.name;
    tagNames = tn;
  }

  const [categories, popular, others, settings, products] = await Promise.all([
    getCategories(),
    popularTags(),
    otherFocusKeywords(id),
    getSettings(),
    db.select({ id: affiliateProducts.id, name: affiliateProducts.name }).from(affiliateProducts).orderBy(affiliateProducts.name),
  ]);

  const noun = type === "page" ? "Page" : "Post";
  let notice: React.ReactNode = null;
  if (message?.startsWith("warn:")) {
    notice = <Notice type="warning">{message.slice(5)}</Notice>;
  } else if (message && MESSAGES[message]) {
    notice = (
      <Notice>
        <p>
          {noun} {MESSAGES[message]}{" "}
          {post && (post.status === "published" ? <Link href={`/${post.slug}/`} target="_blank">View {noun.toLowerCase()}</Link> : <Link href={`/preview/${post.id}/`} target="_blank">Preview {noun.toLowerCase()}</Link>)}
        </p>
      </Notice>
    );
  }

  return (
    <>
      {notice && <div style={{ margin: "10px 20px 0 2px" }}>{notice}</div>}
      <PostEditor
        key={post?.updatedAt ?? "new"}
        type={type}
        post={post}
        tags={tagNames}
        popularTags={popular.map((t) => t.name)}
        categories={categories.map((c) => ({ id: c.id, name: c.name }))}
        products={products}
        otherKeywords={others}
        siteUrl={site.url}
        siteTitle={settings.siteTitle}
        minScore={settings.seoMinScore}
        enforcement={settings.seoEnforcement}
        canPublish={can(session.user, "publish_posts") && (type === "post" || can(session.user, "edit_pages"))}
        revisionCount={revisionCount}
        lastEditedBy={lastEditedBy}
        autosave={autosave}
      />
    </>
  );
}
