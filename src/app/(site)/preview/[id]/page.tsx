import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { categories, posts } from "@/db/schema";
import { ArticleView } from "@/components/blog/article-view";
import { renderMarkdown } from "@/lib/markdown";
import { can } from "@/lib/roles";
import { requireCap } from "@/lib/session";

export const metadata: Metadata = { title: "Preview", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Preview of any post or page, including drafts, for signed-in editors. */
export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireCap("edit_posts");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [post] = await db.select().from(posts).where(eq(posts.id, id));
  if (!post) notFound();
  if (post.authorId !== session.user.id && !can(session.user, "edit_others_posts")) notFound();
  const banner = (
    <p className="mx-auto mt-6 max-w-6xl rounded-lg bg-sun/30 px-4 py-2 text-sm text-forest">
      Preview of a {post.status === "published" ? "published" : post.status} {post.type}. Only signed-in editors can see this page.
    </p>
  );
  if (post.type === "post") {
    const category = post.categoryId
      ? ((await db.select().from(categories).where(eq(categories.id, post.categoryId)))[0] ?? null)
      : null;
    return (
      <>
        <div className="px-4">{banner}</div>
        <ArticleView post={post} category={category} related={[]} />
      </>
    );
  }
  const { html } = renderMarkdown(post.body);
  return (
    <article className="mx-auto max-w-3xl px-4 py-12">
      <p className="mb-6 rounded-lg bg-sun/30 px-4 py-2 text-sm text-forest">
        Preview of a {post.status === "published" ? "published" : post.status} {post.type}. Only signed-in editors can see this page.
      </p>
      <h1 className="text-3xl font-bold leading-tight text-forest sm:text-5xl">{post.title}</h1>
      {post.excerpt && <p className="mt-4 text-lg text-stone">{post.excerpt}</p>}
      {post.featuredImage && (
        <div className="relative mt-8 aspect-[16/9] overflow-hidden rounded-3xl bg-leaf-50">
          <Image src={post.featuredImage} alt={post.featuredImageAlt ?? post.title} fill sizes="768px" className="object-cover" unoptimized />
        </div>
      )}
      <div className="prose prose-lg prose-article mt-10 max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
    </article>
  );
}
