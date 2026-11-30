import Image from "next/image";
import Link from "next/link";
import type { Category, Post } from "@/db/schema";
import { AffiliateProductCard, AffiliateProductGrid } from "@/components/affiliate-product";
import { LeafIcon, PostCard, TopicChip } from "@/components/post-card";
import { getAffiliateProducts, hasAffiliateLinks, productIds, splitShortcodes } from "@/lib/affiliate";
import { readingTime, renderMarkdown } from "@/lib/markdown";
import { topicStyle } from "@/lib/topics";
import { MobileTableOfContents, TableOfContents } from "./table-of-contents";
import { ReadingProgress } from "./reading-progress";

const longDate = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** Whether the editor left the table of contents switched on (defaults to on for older rows). */
function tocEnabled(post: Post) {
  const v = (post as Post & { showToc?: boolean | null }).showToc;
  return v !== false;
}

export async function ArticleView({ post, category, related }: { post: Post; category: Category | null; related: Post[] }) {
  const { html, toc } = renderMarkdown(post.body);
  const segments = splitShortcodes(html);
  const products = await getAffiliateProducts(productIds(segments));
  const showToc = tocEnabled(post) && toc.filter((t) => t.depth === 2).length >= 2;
  const disclose = products.size > 0 || hasAffiliateLinks(html);
  const t = topicStyle(category?.slug);
  const minutes = readingTime(post.body);

  return (
    <>
      <ReadingProgress target="article-body" />
      <article>
        <header className={`relative overflow-hidden ${t.soft}`}>
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:pt-14 lg:grid-cols-[1.1fr_1fr]">
            <div>
              <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-sm text-stone">
                <Link href="/blog/" className="hover:text-forest">Blog</Link>
                {category && (
                  <>
                    <span aria-hidden>/</span>
                    <Link href={`/${category.slug}/`} className="hover:text-forest">{category.name}</Link>
                  </>
                )}
              </nav>
              <TopicChip category={category} className="mt-6" />
              <h1 className="mt-4 font-serif text-[2.2rem] font-semibold leading-[1.1] tracking-tight text-forest sm:text-5xl">
                {post.title}
              </h1>
              {post.excerpt && <p className="mt-5 text-lg leading-relaxed text-stone sm:text-xl">{post.excerpt}</p>}
              <div className="mt-7 flex flex-wrap items-center gap-3 text-sm">
                <span className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-medium text-forest ring-1 ring-leaf-100">
                  <LeafIcon className="h-4 w-4 text-leaf-500" />
                  {minutes} min read
                </span>
                <time dateTime={post.updatedAt.toISOString()} className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-medium text-forest ring-1 ring-leaf-100">
                  Updated {longDate(post.updatedAt)}
                </time>
              </div>
            </div>
            {post.featuredImage && (
              <div className="relative">
                <div className="absolute -bottom-4 -right-4 h-full w-full rounded-[2.5rem] rounded-tl-[6rem] bg-sun/70" aria-hidden />
                <div className="relative aspect-[4/3] overflow-hidden rounded-[2.5rem] rounded-tl-[6rem] bg-white shadow-xl">
                  <Image
                    src={post.featuredImage}
                    alt={post.featuredImageAlt ?? post.title}
                    fill
                    priority
                    sizes="(min-width:1024px) 520px, 100vw"
                    className="object-cover"
                  />
                </div>
              </div>
            )}
          </div>
        </header>

        <div
          className={`mx-auto mt-12 grid max-w-6xl gap-10 px-4 ${showToc ? "lg:grid-cols-[16rem_minmax(0,1fr)] xl:gap-16" : ""}`}
        >
          {showToc && (
            <aside className="hidden lg:block">
              <div className="sticky top-28">
                <TableOfContents items={toc} />
              </div>
            </aside>
          )}

          <div id="article-body" className={`min-w-0 ${showToc ? "" : "mx-auto w-full max-w-3xl"}`}>
            {disclose && (
              <p className="mb-8 flex max-w-3xl gap-3 rounded-2xl bg-paper px-4 py-3 text-sm leading-relaxed text-stone">
                <span aria-hidden className="text-base">🌱</span>
                <span>
                  We may earn a small commission when you buy through links on this page, at no extra cost to you.{" "}
                  <Link href="/affiliate-disclosure/" className="font-semibold text-leaf-700 underline underline-offset-2">
                    How we choose products
                  </Link>
                </span>
              </p>
            )}
            {showToc && (
              <div className="mb-10 lg:hidden">
                <MobileTableOfContents items={toc} />
              </div>
            )}
            <div className="prose prose-lg prose-article max-w-3xl">
              {segments.map((s, i) => {
                if (s.kind === "html") return <div key={i} className="contents" dangerouslySetInnerHTML={{ __html: s.html }} />;
                if (s.kind === "product") {
                  const p = products.get(s.id);
                  return p ? <AffiliateProductCard key={i} product={p} layout={s.layout} /> : null;
                }
                const list = s.ids.map((id) => products.get(id)).filter((p) => !!p);
                return <AffiliateProductGrid key={i} products={list} />;
              })}
            </div>

            {category && (
              <Link
                href={`/${category.slug}/`}
                className="group mt-14 flex max-w-3xl items-center justify-between gap-6 rounded-[2rem] bg-forest p-6 text-white sm:p-8"
              >
                <span>
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-sun">Keep growing</span>
                  <span className="mt-2 block font-serif text-2xl font-semibold">More {category.name.toLowerCase()} guides</span>
                  {category.description && <span className="mt-1 block text-sm text-leaf-200">{category.description}</span>}
                </span>
                <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-sun text-xl text-forest transition group-hover:translate-x-1">
                  →
                </span>
              </Link>
            )}
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="keep-reading" className="mx-auto mt-20 max-w-6xl px-4">
          <div className="flex items-end justify-between gap-4">
            <h2 id="keep-reading" className="font-serif text-3xl font-semibold text-forest">You might also dig</h2>
            {category && (
              <Link href={`/${category.slug}/`} className="text-sm font-semibold text-leaf-700 hover:text-leaf-800">
                All {category.name} →
              </Link>
            )}
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p) => (
              <PostCard key={p.id} post={p} category={category} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
