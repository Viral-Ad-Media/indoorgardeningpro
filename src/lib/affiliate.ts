import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Affiliate product blocks.
 *
 * Editors manage products in the admin (affiliate_products table) and place them
 * in an article's Markdown on a line of their own:
 *
 *   [product id="12"]                      one product, using its saved layout
 *   [product id="12" layout="horizontal"]  override the layout for this spot
 *   [products ids="1,2,3"]                 a side-by-side comparison
 *
 * The article HTML is split around those shortcodes so the product cards can be
 * rendered as real components between the prose chunks.
 */

export type ProductLayout = "card" | "horizontal" | "compact";

export type AffiliateProduct = {
  id: number;
  name: string;
  image: string | null;
  imageAlt: string | null;
  url: string;
  buttonText: string;
  price: string | null;
  badge: string | null;
  rating: number | null;
  description: string | null;
  pros: string[];
  cons: string[];
  layout: ProductLayout;
  accentColor: string | null;
};

export type BodySegment =
  | { kind: "html"; html: string }
  | { kind: "product"; id: number; layout?: ProductLayout }
  | { kind: "products"; ids: number[] };

const LAYOUTS: ProductLayout[] = ["card", "horizontal", "compact"];

// <p>[product id="12" layout="horizontal"]</p>, with quotes possibly HTML-encoded or curly.
const SHORTCODE = /<p>\s*\[(products?)\s+([^\]]*?)\]\s*<\/p>/gi;
const ATTR = /(\w+)\s*=\s*(?:"([^"]*)"|&quot;(.*?)&quot;|&#34;(.*?)&#34;|“([^”]*)”|([^\s\]]+))/g;

function parseAttrs(s: string) {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(ATTR)) {
    out[m[1].toLowerCase()] = (m[2] ?? m[3] ?? m[4] ?? m[5] ?? m[6] ?? "").trim();
  }
  return out;
}

const toId = (s: string) => {
  const n = Number(s.trim());
  return Number.isInteger(n) && n > 0 ? n : null;
};

export function splitShortcodes(html: string): BodySegment[] {
  const segments: BodySegment[] = [];
  let last = 0;
  for (const m of html.matchAll(SHORTCODE)) {
    const attrs = parseAttrs(m[2]);
    let seg: BodySegment | null = null;
    if (m[1].toLowerCase() === "product") {
      const id = toId(attrs.id ?? "");
      const layout = LAYOUTS.find((l) => l === attrs.layout);
      if (id) seg = { kind: "product", id, layout };
    } else {
      const ids = (attrs.ids ?? "").split(",").map(toId).filter((n): n is number => n !== null);
      if (ids.length) seg = { kind: "products", ids };
    }
    if (!seg) continue; // malformed shortcode: leave it in the text so the editor notices
    const before = html.slice(last, m.index);
    if (before.trim()) segments.push({ kind: "html", html: before });
    segments.push(seg);
    last = m.index! + m[0].length;
  }
  const rest = html.slice(last);
  if (rest.trim()) segments.push({ kind: "html", html: rest });
  return segments;
}

export function productIds(segments: BodySegment[]) {
  const ids = new Set<number>();
  for (const s of segments) {
    if (s.kind === "product") ids.add(s.id);
    if (s.kind === "products") s.ids.forEach((i) => ids.add(i));
  }
  return [...ids];
}

type Row = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v : null);
const list = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()) : []);

function toProduct(r: Row): AffiliateProduct | null {
  const url = str(r.url);
  if (!url || !/^https?:\/\//i.test(url)) return null;
  const rating = r.rating == null ? null : Number(r.rating);
  return {
    id: Number(r.id),
    name: String(r.name ?? ""),
    image: str(r.image),
    imageAlt: str(r.image_alt),
    url,
    buttonText: str(r.button_text) ?? "Check price",
    price: str(r.price),
    badge: str(r.badge),
    rating: rating != null && Number.isFinite(rating) ? Math.max(0, Math.min(5, rating)) : null,
    description: str(r.description),
    pros: list(r.pros),
    cons: list(r.cons),
    layout: LAYOUTS.find((l) => l === r.layout) ?? "card",
    accentColor: str(r.accent_color),
  };
}

/**
 * Loads products by id. Queried with raw SQL against the columns the admin
 * creates, and returns nothing (instead of failing the article) if the table
 * is not there yet, e.g. before the migration has run.
 */
export async function getAffiliateProducts(ids: number[]): Promise<Map<number, AffiliateProduct>> {
  const map = new Map<number, AffiliateProduct>();
  if (!ids.length) return map;
  try {
    const res = (await db.execute(
      sql`select * from affiliate_products where id in (${sql.join(ids.map((i) => sql`${i}`), sql`, `)})`,
    )) as unknown as { rows: Row[] };
    for (const r of res.rows ?? []) {
      const p = toProduct(r);
      if (p) map.set(p.id, p);
    }
  } catch (err) {
    console.warn("[affiliate] could not load products:", err instanceof Error ? err.message : err);
  }
  return map;
}

/** True when the article links to a store, so the disclosure note should show. */
export function hasAffiliateLinks(html: string) {
  return /href="https?:\/\/(?:www\.)?(?:amazon\.[a-z.]+|amzn\.to|amzn\.com)\//i.test(html);
}
