import Image from "next/image";
import Link from "next/link";
import type { Category, Post } from "@/db/schema";
import { readingTime } from "@/lib/markdown";
import { topicStyle } from "@/lib/topics";

type Row = { post: Post; category: Category | null };

const shortDate = (d: Date | null) =>
  d ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : null;

export function LeafIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="currentColor">
      <path d="M20.5 3.5C11 3.6 5 8.4 5 15c0 1.5.4 2.9 1 4.1L3.3 21.8l1.4 1.4 2.6-2.6c1.3.9 2.9 1.4 4.6 1.4 6.7 0 9.6-7.6 8.6-18.5ZM8 17.8c2.3-4.4 5.4-7.4 9.5-9.6-3.4 2.9-6 6.1-8 10.1L8 17.8Z" />
    </svg>
  );
}

function Meta({ post, light = false }: { post: Post; light?: boolean }) {
  return (
    <p className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium ${light ? "text-white/80" : "text-stone"}`}>
      <span className="inline-flex items-center gap-1">
        <LeafIcon className={`h-3.5 w-3.5 ${light ? "text-sun" : "text-leaf-500"}`} />
        {readingTime(post.body)} min read
      </span>
      {post.publishedAt && (
        <time dateTime={post.updatedAt.toISOString()}>{shortDate(post.updatedAt)}</time>
      )}
    </p>
  );
}

export function TopicChip({ category, className = "" }: { category: Category | null | undefined; className?: string }) {
  if (!category) return null;
  const t = topicStyle(category.slug);
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-[11px] font-semibold uppercase tracking-wider ${t.chip} ${className}`}>
      {category.name}
    </span>
  );
}

/** The standard grid card, styled like a seed packet: picture on top, details below a dashed fold. */
export function PostCard({ post, category }: { post: Post; category?: Category | null }) {
  const t = topicStyle(category?.slug);
  return (
    <article className="group relative flex flex-col rounded-[1.75rem] bg-white p-3 shadow-[0_1px_0_rgba(22,48,42,0.06),0_12px_30px_-18px_rgba(22,48,42,0.35)] ring-1 ring-leaf-100 transition duration-300 hover:-translate-y-1 hover:shadow-[0_1px_0_rgba(22,48,42,0.06),0_22px_40px_-20px_rgba(22,48,42,0.45)]">
      <div className={`relative aspect-[4/3] overflow-hidden rounded-[1.25rem] rounded-tr-[3rem] ${t.soft}`}>
        {post.featuredImage && (
          <Image
            src={post.featuredImage}
            alt={post.featuredImageAlt ?? ""}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-700 group-hover:scale-105"
          />
        )}
        <TopicChip category={category} className="absolute left-3 top-3 shadow-sm" />
      </div>
      <div className="flex flex-1 flex-col px-3 pb-3 pt-5">
        <h3 className="font-serif text-xl font-semibold leading-snug text-forest">
          <Link href={`/${post.slug}/`} className="after:absolute after:inset-0 after:rounded-[1.75rem] group-hover:text-leaf-700">
            {post.title}
          </Link>
        </h3>
        <p className="mb-5 mt-2 line-clamp-3 text-sm leading-relaxed text-stone">{post.excerpt}</p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-dashed border-leaf-200 pt-4">
          <Meta post={post} />
          <span
            aria-hidden
            className={`grid h-9 w-9 shrink-0 place-items-center rounded-full ${t.soft} ${t.text} transition group-hover:translate-x-0.5 group-hover:bg-forest group-hover:text-sun`}
          >
            →
          </span>
        </div>
      </div>
    </article>
  );
}

/** Large lead story: photo on top, story on a deep green panel that overlaps it. */
export function FeatureCard({ post, category }: Row) {
  return (
    <article className="group relative isolate flex flex-col overflow-hidden rounded-[2rem] rounded-tr-[5rem] bg-forest text-white">
      <div className="relative aspect-[16/9] overflow-hidden bg-leaf-900">
        {post.featuredImage && (
          <Image
            src={post.featuredImage}
            alt={post.featuredImageAlt ?? ""}
            fill
            priority
            sizes="(min-width: 1024px) 66vw, 100vw"
            className="object-cover transition duration-1000 group-hover:scale-105"
          />
        )}
        <div className="absolute left-5 top-5 flex items-center gap-2 sm:left-8 sm:top-8">
          <span className="rounded-full bg-sun px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-forest shadow">Featured</span>
          <TopicChip category={category} className="shadow" />
        </div>
      </div>
      <div className="relative flex flex-1 flex-col p-6 sm:p-9">
        <svg viewBox="0 0 400 24" aria-hidden className="absolute -top-[23px] left-0 h-6 w-full text-forest" preserveAspectRatio="none">
          <path d="M0 24V14C80 0 160 0 240 10s120 10 160 0v14Z" fill="currentColor" />
        </svg>
        <h2 className="max-w-2xl font-serif text-3xl font-semibold leading-tight sm:text-[2.4rem]">
          <Link href={`/${post.slug}/`} className="after:absolute after:inset-0 group-hover:text-sun">
            {post.title}
          </Link>
        </h2>
        <p className="mt-3 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">{post.excerpt}</p>
        <div className="mt-auto flex items-center justify-between gap-4 pt-6">
          <Meta post={post} light />
          <span className="hidden rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-forest transition group-hover:bg-sun sm:inline-block">
            Read the guide →
          </span>
        </div>
      </div>
    </article>
  );
}

/** Compact row used beside the lead story. */
export function MiniCard({ post, category, index }: Row & { index: number }) {
  const t = topicStyle(category?.slug);
  return (
    <article className="group relative flex gap-4 rounded-[1.5rem] bg-white p-3 ring-1 ring-leaf-100 transition hover:ring-leaf-300">
      <div className={`relative aspect-square w-28 shrink-0 overflow-hidden rounded-2xl rounded-tr-[2rem] sm:w-32 ${t.soft}`}>
        {post.featuredImage && (
          <Image src={post.featuredImage} alt="" fill sizes="128px" className="object-cover transition duration-500 group-hover:scale-110" />
        )}
      </div>
      <div className="flex min-w-0 flex-col py-1 pr-2">
        <p className={`text-[11px] font-semibold uppercase tracking-wider ${t.text}`}>
          <span className="mr-1.5 font-serif text-sm normal-case text-stone">0{index}</span>
          {category?.name}
        </p>
        <h3 className="mt-1.5 line-clamp-3 font-serif text-lg font-semibold leading-snug text-forest group-hover:text-leaf-700">
          <Link href={`/${post.slug}/`} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        <div className="mt-auto pt-2">
          <Meta post={post} />
        </div>
      </div>
    </article>
  );
}

export function PostGrid({ rows }: { rows: Row[] }) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map(({ post, category }) => (
        <PostCard key={post.id} post={post} category={category} />
      ))}
    </div>
  );
}
