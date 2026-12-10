import Image from "next/image";
import Link from "next/link";
import type { Category, Post } from "@/db/schema";
import { Pagination } from "@/components/pagination";
import { FeatureCard, LeafIcon, MiniCard, PostCard } from "@/components/post-card";
import { topicStyle } from "@/lib/topics";

type Row = { post: Post; category: Category | null };

type Props = {
  rows: Row[];
  page: number;
  pages: number;
  total: number;
  topics: (Category & { count: number })[];
  /** Set on a topic hub such as /plant-care/. */
  topic?: Category | null;
};

/** Shared layout for /blog/ and the topic hubs. */
export function BlogIndex({ rows, page, pages, total, topics, topic = null }: Props) {
  const base = topic ? `/${topic.slug}/` : "/blog/";
  const showcase = page === 1 && rows.length >= 4;
  const [lead, ...others] = rows;
  const side = showcase ? others.slice(0, 3) : [];
  const grid = showcase ? others.slice(3) : rows;

  return (
    <>
      {topic ? <TopicMasthead topic={topic} total={total} /> : <BlogMasthead total={total} topics={topics} />}
      <TopicBar topics={topics} active={topic?.slug ?? null} total={topics.reduce((n, t) => n + t.count, 0)} />

      <div className="mx-auto max-w-6xl px-4">
        {showcase && lead && (
          <section aria-label="Featured guides" className="mt-10 grid gap-6 lg:grid-cols-[1.55fr_1fr]">
            <FeatureCard post={lead.post} category={lead.category} />
            <div className="flex flex-col gap-4">
              <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-stone">
                <span className="h-px flex-1 bg-leaf-200" />
                Fresh picks
                <span className="h-px flex-1 bg-leaf-200" />
              </p>
              {side.map((r, i) => (
                <MiniCard key={r.post.id} post={r.post} category={r.category} index={i + 1} />
              ))}
            </div>
          </section>
        )}

        {showcase && !topic && <TopicShelf topics={topics} />}

        {grid.length > 0 && (
          <section aria-labelledby="all-guides" className="mt-16">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="all-guides" className="font-serif text-3xl font-semibold text-forest sm:text-4xl">
                {page === 1 ? (topic ? `More ${topic.name.toLowerCase()} guides` : "Fresh from the potting bench") : `Page ${page}`}
              </h2>
              <p className="text-sm text-stone">
                {total} {total === 1 ? "guide" : "guides"}
                {pages > 1 && ` · page ${page} of ${pages}`}
              </p>
            </div>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {grid.map(({ post, category }) => (
                <PostCard key={post.id} post={post} category={category} />
              ))}
            </div>
          </section>
        )}

        {rows.length === 0 && (
          <div className="mt-16 rounded-[2rem] bg-white p-12 text-center ring-1 ring-leaf-100">
            <p className="font-serif text-2xl text-forest">Nothing planted here yet.</p>
            <p className="mt-2 text-stone">New guides are on the way. In the meantime, browse everything on the blog.</p>
            <Link href="/blog/" className="mt-6 inline-block rounded-full bg-forest px-6 py-3 font-semibold text-white">
              See all guides
            </Link>
          </div>
        )}

        <Pagination base={base} page={page} pages={pages} pathPages={!!topic} />
      </div>
    </>
  );
}

function Sprig({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 320" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
      <path d="M100 318C100 220 96 120 120 8" />
      <path d="M101 250c-30-6-58-28-66-62 34 2 58 24 66 62Z" fill="currentColor" fillOpacity=".35" />
      <path d="M102 196c30-8 54-32 60-66-34 4-56 28-60 66Z" fill="currentColor" fillOpacity=".35" />
      <path d="M106 138c-26-10-44-34-46-64 30 6 46 30 46 64Z" fill="currentColor" fillOpacity=".35" />
      <path d="M112 86c22-10 36-30 38-56-26 6-38 26-38 56Z" fill="currentColor" fillOpacity=".35" />
    </svg>
  );
}

function BlogMasthead({ total, topics }: { total: number; topics: (Category & { count: number })[] }) {
  const pics = topics.filter((t) => t.image).slice(0, 3);
  return (
    <section className="relative overflow-hidden bg-paper">
      <Sprig className="pointer-events-none absolute -left-10 bottom-[-4rem] hidden h-80 sm:block text-leaf-200 sm:h-[26rem]" />
      <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pb-14 pt-14 sm:pt-20 lg:grid-cols-[1.25fr_1fr]">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-[0.18em] text-leaf-700 ring-1 ring-leaf-100">
            <LeafIcon className="h-4 w-4 text-leaf-500" />
            The Grow Journal
          </p>
          <h1 className="mt-6 font-serif text-[2.6rem] font-semibold leading-[1.05] tracking-tight text-forest sm:text-6xl lg:text-7xl">
            Grow notes for{" "}
            <span className="relative inline-block italic text-leaf-600">
              happier
              <svg viewBox="0 0 220 18" aria-hidden className="absolute -bottom-2 left-0 h-3 w-full text-sun" preserveAspectRatio="none">
                <path d="M2 13C50 3 120 2 218 9" stroke="currentColor" strokeWidth="6" fill="none" strokeLinecap="round" />
              </svg>
            </span>{" "}
            plants.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-stone">
            Practical, no-jargon guides to light, water, soil, herbs and hydroponics, so the plants on your windowsill
            thrive instead of just surviving.
          </p>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-stone">Guides</dt>
              <dd className="font-serif text-3xl font-semibold text-forest">{total}</dd>
            </div>
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-stone">Topics</dt>
              <dd className="font-serif text-3xl font-semibold text-forest">{topics.length}</dd>
            </div>
          </dl>
        </div>

        {pics.length === 3 && (
          <div aria-hidden className="relative mx-auto hidden h-[22rem] w-full max-w-sm sm:block">
            {pics.map((t, i) => (
              <div
                key={t.id}
                className={[
                  "absolute overflow-hidden bg-white p-2 shadow-xl ring-1 ring-black/5",
                  i === 0 && "left-0 top-6 h-56 w-44 -rotate-6 rounded-[1.5rem] rounded-tr-[3rem]",
                  i === 1 && "right-0 top-0 h-48 w-48 rotate-3 rounded-full",
                  i === 2 && "bottom-0 left-1/3 h-48 w-52 -rotate-2 rounded-[1.5rem] rounded-bl-[3rem]",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div className={`relative h-full w-full overflow-hidden ${i === 1 ? "rounded-full" : "rounded-[1.1rem]"}`}>
                  <Image src={t.image!} alt="" fill sizes="220px" className="object-cover" />
                </div>
              </div>
            ))}
            <span className="absolute -right-2 bottom-10 rotate-6 rounded-full bg-sun px-4 py-2 text-sm font-bold text-forest shadow-lg">
              Grow it yourself
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

function TopicMasthead({ topic, total }: { topic: Category; total: number }) {
  const t = topicStyle(topic.slug);
  return (
    <section className={`relative overflow-hidden ${t.soft}`}>
      <Sprig className={`pointer-events-none absolute -right-8 bottom-[-5rem] h-96 opacity-60 ${t.text}`} />
      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:py-20 md:grid-cols-[1.4fr_1fr]">
        <div>
          <nav aria-label="Breadcrumb" className="text-sm text-stone">
            <Link href="/blog/" className="hover:text-forest">Blog</Link>
            <span className="mx-2">/</span>
            <span className="text-forest">{topic.name}</span>
          </nav>
          <h1 className="mt-4 font-serif text-5xl font-semibold leading-tight tracking-tight text-forest sm:text-6xl">{topic.name}</h1>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-stone">{topic.description}</p>
          <p className={`mt-6 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold ring-1 ${t.ring} ${t.text}`}>
            <LeafIcon className="h-4 w-4" />
            {total} {total === 1 ? "guide" : "guides"} in this topic
          </p>
        </div>
        {topic.image && (
          <div className="relative hidden aspect-square overflow-hidden rounded-full border-[10px] border-white shadow-xl md:block">
            <Image src={topic.image} alt="" fill sizes="400px" priority className="object-cover" />
          </div>
        )}
      </div>
    </section>
  );
}

function TopicBar({ topics, active, total }: { topics: (Category & { count: number })[]; active: string | null; total: number }) {
  const pill = "inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition";
  return (
    <div className="sticky top-16 z-30 border-y border-leaf-100 bg-cream/85 backdrop-blur sm:top-20">
      <nav aria-label="Blog topics" className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none]">
        <Link
          href="/blog/"
          aria-current={active === null ? "page" : undefined}
          className={`${pill} ${active === null ? "bg-forest text-white" : "bg-white text-forest ring-1 ring-leaf-100 hover:ring-leaf-300"}`}
        >
          All guides
          <span className={`rounded-full px-2 py-0.5 text-xs ${active === null ? "bg-white/15" : "bg-leaf-50"}`}>{total}</span>
        </Link>
        {topics.map((t) => {
          const s = topicStyle(t.slug);
          const on = active === t.slug;
          return (
            <Link
              key={t.id}
              href={`/${t.slug}/`}
              aria-current={on ? "page" : undefined}
              className={`${pill} ${on ? s.chip : "bg-white text-forest ring-1 ring-leaf-100 hover:ring-leaf-300"}`}
            >
              <span className={`h-2 w-2 rounded-full ${on ? "bg-white" : s.dot}`} />
              {t.name}
              <span className={`rounded-full px-2 py-0.5 text-xs ${on ? "bg-white/20" : s.soft}`}>{t.count}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

function TopicShelf({ topics }: { topics: (Category & { count: number })[] }) {
  if (!topics.length) return null;
  return (
    <section aria-labelledby="pick-a-path" className="relative mt-16 overflow-hidden rounded-[2.5rem] bg-forest px-6 py-12 text-white sm:px-12">
      <Sprig className="pointer-events-none absolute -right-6 -top-10 h-80 text-leaf-800" />
      <div className="relative max-w-xl">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-sun">Pick your path</p>
        <h2 id="pick-a-path" className="mt-3 font-serif text-3xl font-semibold sm:text-4xl">What are you growing this season?</h2>
      </div>
      <div className="relative mt-8 grid gap-4 md:grid-cols-3">
        {topics.map((t) => (
          <Link
            key={t.id}
            href={`/${t.slug}/`}
            className="group flex items-center gap-4 rounded-[1.5rem] bg-white/5 p-4 ring-1 ring-white/10 transition hover:bg-white/10 hover:ring-sun/60"
          >
            <span className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full ring-2 ring-sun/70">
              {t.image && <Image src={t.image} alt="" fill sizes="80px" className="object-cover transition duration-500 group-hover:scale-110" />}
            </span>
            <span className="min-w-0">
              <span className="block font-serif text-xl font-semibold">{t.name}</span>
              <span className="mt-1 block text-sm text-leaf-200">
                {t.count} {t.count === 1 ? "guide" : "guides"} <span className="text-sun transition group-hover:ml-1">→</span>
              </span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
