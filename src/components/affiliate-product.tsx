/* eslint-disable @next/next/no-img-element -- product images can live on any store's CDN */
import type { CSSProperties } from "react";
import type { AffiliateProduct, ProductLayout } from "@/lib/affiliate";

const REL = "sponsored nofollow noopener";

/** Only plain hex colours are accepted from the admin, so nothing else can reach the style attribute. */
function accentVars(color: string | null): CSSProperties | undefined {
  if (!color || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) return undefined;
  const hex = color.length === 4 ? color.replace(/[0-9a-f]/gi, (c) => c + c).slice(1) : color.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return { "--accent": color, "--accent-ink": lum > 0.55 ? "#16302a" : "#ffffff" } as CSSProperties;
}

function Stars({ rating }: { rating: number }) {
  const pct = (rating / 5) * 100;
  const row = "★★★★★";
  return (
    <span className="inline-flex items-center gap-1.5 text-sm">
      <span className="relative inline-block leading-none tracking-[0.15em]" aria-hidden>
        <span className="text-leaf-100">{row}</span>
        <span className="absolute inset-0 overflow-hidden whitespace-nowrap text-sun-dark" style={{ width: `${pct}%` }}>
          {row}
        </span>
      </span>
      <span className="font-semibold text-forest">{rating.toFixed(1)}</span>
      <span className="sr-only">out of 5</span>
    </span>
  );
}

function Badge({ text, className = "" }: { text: string; className?: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full bg-[var(--accent,#16302a)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--accent-ink,#f6c445)] shadow-sm ${className}`}
    >
      <svg viewBox="0 0 20 20" className="h-3.5 w-3.5" fill="currentColor" aria-hidden>
        <path d="M10 1.5 12.6 7l6 .6-4.5 4 1.3 5.9L10 14.6 4.6 17.5 5.9 11.6 1.4 7.6l6-.6L10 1.5Z" />
      </svg>
      {text}
    </span>
  );
}

function Cta({ p, full = false }: { p: AffiliateProduct; full?: boolean }) {
  return (
    <a
      href={p.url}
      target="_blank"
      rel={REL}
      className={`inline-flex items-center justify-center gap-2 rounded-full bg-[var(--accent,#0e6a3d)] px-6 py-3 text-sm font-bold text-[var(--accent-ink,#ffffff)] shadow-[0_8px_20px_-10px_rgba(14,106,61,0.8)] transition hover:brightness-110 active:translate-y-px ${
        full ? "w-full" : ""
      }`}
    >
      {p.buttonText}
      <svg viewBox="0 0 20 20" className="h-4 w-4" fill="currentColor" aria-hidden>
        <path d="M11 3h6v6h-2V6.4l-6.3 6.3-1.4-1.4L13.6 5H11V3ZM4 5h4v2H5v8h8v-3h2v5H3V5h1Z" />
      </svg>
    </a>
  );
}

function ProductImage({ p, className }: { p: AffiliateProduct; className: string }) {
  return (
    <a href={p.url} target="_blank" rel={REL} tabIndex={-1} className={`block bg-white ${className}`}>
      {p.image ? (
        <img src={p.image} alt={p.imageAlt ?? p.name} loading="lazy" className="h-full w-full object-contain p-4 transition duration-500 hover:scale-105" />
      ) : (
        <span className="grid h-full w-full place-items-center text-4xl" aria-hidden>🪴</span>
      )}
    </a>
  );
}

function ProsCons({ p, cols = false }: { p: AffiliateProduct; cols?: boolean }) {
  if (!p.pros.length && !p.cons.length) return null;
  return (
    <div className={`grid gap-4 text-sm ${cols ? "sm:grid-cols-2" : ""}`}>
      {p.pros.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-leaf-700">What we like</p>
          <ul className="mt-2 space-y-1.5">
            {p.pros.map((x) => (
              <li key={x} className="flex gap-2 text-ink">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-leaf-100 text-[10px] font-bold text-leaf-700">✓</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      )}
      {p.cons.length > 0 && (
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-clay-700">Keep in mind</p>
          <ul className="mt-2 space-y-1.5">
            {p.cons.map((x) => (
              <li key={x} className="flex gap-2 text-ink">
                <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full bg-clay-50 text-[10px] font-bold text-clay-700">–</span>
                {x}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function AffiliateProductCard({ product: p, layout }: { product: AffiliateProduct; layout?: ProductLayout }) {
  const mode = layout ?? p.layout;
  const style = accentVars(p.accentColor);

  if (mode === "compact") {
    return (
      <aside style={style} className="not-prose my-8 flex flex-wrap items-center gap-4 rounded-[1.5rem] bg-white p-3 pr-4 ring-1 ring-leaf-100 sm:flex-nowrap">
        <ProductImage p={p} className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl ring-1 ring-leaf-100 [&_img]:p-2" />
        <div className="min-w-0 flex-1">
          {p.badge && <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent,#13804a)]">{p.badge}</p>}
          <p className="font-serif text-lg font-semibold leading-snug text-forest">{p.name}</p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3">
            {p.rating != null && <Stars rating={p.rating} />}
            {p.price && <span className="text-sm font-semibold text-stone">{p.price}</span>}
          </div>
        </div>
        <Cta p={p} />
      </aside>
    );
  }

  if (mode === "horizontal") {
    return (
      <aside
        style={style}
        className="not-prose relative my-10 grid overflow-hidden rounded-[2rem] rounded-tr-[4rem] bg-white shadow-[0_24px_50px_-30px_rgba(22,48,42,0.45)] ring-1 ring-leaf-100 sm:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]"
      >
        <div className="relative bg-gradient-to-br from-paper to-white">
          {p.badge && <Badge text={p.badge} className="absolute left-4 top-4 z-10" />}
          <ProductImage p={p} className="aspect-square h-full w-full !bg-transparent sm:aspect-auto sm:min-h-[18rem]" />
        </div>
        <div className="flex flex-col gap-4 p-6 sm:p-8">
          <div>
            <p className="font-serif text-2xl font-semibold leading-tight text-forest">{p.name}</p>
            {p.rating != null && <div className="mt-2"><Stars rating={p.rating} /></div>}
          </div>
          {p.description && <p className="text-[15px] leading-relaxed text-stone">{p.description}</p>}
          <ProsCons p={p} cols />
          <div className="mt-auto flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-leaf-200 pt-5">
            {p.price ? <p className="font-serif text-2xl font-semibold text-forest">{p.price}</p> : <span />}
            <Cta p={p} />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside style={style} className="not-prose relative mx-auto my-10 flex max-w-md flex-col overflow-hidden rounded-[2rem] bg-white shadow-[0_24px_50px_-30px_rgba(22,48,42,0.45)] ring-1 ring-leaf-100">
      <ProductCardInner p={p} />
    </aside>
  );
}

function ProductCardInner({ p }: { p: AffiliateProduct }) {
  return (
    <>
      <div className="relative bg-gradient-to-b from-paper to-white">
        {p.badge && <Badge text={p.badge} className="absolute left-4 top-4 z-10" />}
        <ProductImage p={p} className="aspect-[4/3] w-full !bg-transparent" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-6">
        <p className="font-serif text-xl font-semibold leading-snug text-forest">{p.name}</p>
        {p.rating != null && <Stars rating={p.rating} />}
        {p.description && <p className="text-sm leading-relaxed text-stone">{p.description}</p>}
        <ProsCons p={p} />
        <div className="mt-auto space-y-3 border-t border-dashed border-leaf-200 pt-4">
          {p.price && <p className="text-center font-serif text-xl font-semibold text-forest">{p.price}</p>}
          <Cta p={p} full />
        </div>
      </div>
    </>
  );
}

/** [products ids="1,2,3"]: a side-by-side comparison that scrolls sideways on phones. */
export function AffiliateProductGrid({ products }: { products: AffiliateProduct[] }) {
  if (!products.length) return null;
  return (
    <section aria-label="Product comparison" className="not-prose my-12 -mx-4 sm:mx-0">
      <div
        className={`flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-4 sm:grid sm:overflow-visible sm:px-0 ${
          products.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3"
        }`}
      >
        {products.map((p, i) => (
          <article
            key={p.id}
            style={accentVars(p.accentColor)}
            className="relative flex w-[78%] shrink-0 snap-center flex-col overflow-hidden rounded-[1.75rem] bg-white ring-1 ring-leaf-100 sm:w-auto"
          >
            <span className="absolute right-4 top-4 z-10 grid h-8 w-8 place-items-center rounded-full bg-forest font-serif text-sm font-semibold text-sun">
              {i + 1}
            </span>
            <ProductCardInner p={p} />
          </article>
        ))}
      </div>
    </section>
  );
}
