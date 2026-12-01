import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArticleView } from "@/components/blog/article-view";
import { BlogIndex } from "@/components/blog/blog-index";
import { getCategoryBySlug, getPublishedBySlug, listPostsForIndex, relatedPosts, topicsWithCounts } from "@/lib/content";
import { renderMarkdown } from "@/lib/markdown";
import { applyRedirect } from "@/lib/redirects";
import { site } from "@/lib/site";

export const revalidate = 86400;

// Nothing is built ahead of time, so the build never needs the database: each page is
// rendered on its first visit, then cached (see revalidate above).
export function generateStaticParams() {
  return [];
}

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategoryBySlug(slug);
  if (cat) {
    return { title: cat.name, description: cat.description, alternates: { canonical: `/${cat.slug}/` } };
  }
  const row = await getPublishedBySlug(slug);
  if (!row) return {};
  const { post } = row;
  const description = post.seoDescription ?? post.excerpt;
  return {
    title: post.seoTitle ?? post.title,
    description,
    alternates: { canonical: post.canonicalUrl || `/${post.slug}/` },
    robots: post.noindex ? { index: false, follow: true } : undefined,
    openGraph: {
      type: post.type === "post" ? "article" : "website",
      title: post.seoTitle ?? post.title,
      description,
      images: post.featuredImage ? [post.featuredImage] : undefined,
      publishedTime: post.publishedAt?.toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
    },
  };
}

export default async function SlugPage({ params, searchParams }: Props) {
  const { slug } = await params;

  // Category hubs keep their old WordPress URLs (/plant-guide/, /plant-care/, /green-house/).
  const cat = await getCategoryBySlug(slug);
  if (cat) {
    const page = Math.max(1, Number((await searchParams).page) || 1);
    const [{ rows, pages, total }, topics] = await Promise.all([
      listPostsForIndex({ categoryId: cat.id, page }),
      topicsWithCounts(),
    ]);
    return <BlogIndex rows={rows} page={page} pages={pages} total={total} topics={topics} topic={cat} />;
  }

  const row = await getPublishedBySlug(slug);
  if (!row) {
    await applyRedirect(`/${slug}/`);
    notFound();
  }
  const { post, category } = row;
  if (post.type === "page") {
    const { html } = renderMarkdown(post.body);
    return (
      <article className="mx-auto max-w-3xl px-4 py-14">
        <h1 className="text-4xl font-bold text-forest">{post.title}</h1>
        <div className="prose prose-lg prose-article mt-8 max-w-none" dangerouslySetInnerHTML={{ __html: html }} />
      </article>
    );
  }

  const related = await relatedPosts(post.categoryId, post.id);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: post.featuredImage ? [new URL(post.featuredImage, site.url).toString()] : undefined,
    datePublished: post.publishedAt?.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name, logo: { "@type": "ImageObject", url: `${site.url}/logo.png` } },
    mainEntityOfPage: `${site.url}/${post.slug}/`,
  };

  return (
    <>
      <ArticleView post={post} category={category} related={related} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </>
  );
}
