"use server";
import { and, eq, ilike, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { AFFILIATE_LAYOUTS, affiliateProducts, posts } from "@/db/schema";
import { requireCap } from "@/lib/session";

const lines = z
  .string()
  .default("")
  .transform((s) => s.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 12));

const ProductInput = z.object({
  name: z.string().trim().min(1, "Add a product name.").max(200),
  image: z
    .string()
    .trim()
    .refine((v) => v === "" || v.startsWith("/") || /^https:\/\//.test(v), "Product image must be a media library image or an https URL.")
    .default(""),
  imageAlt: z.string().trim().max(200).default(""),
  url: z.string().trim().url("Add the product link (a full https:// URL).").refine((v) => /^https?:\/\//.test(v), "Use an http(s) link."),
  buttonText: z.string().trim().max(40).default("Check price"),
  price: z.string().trim().max(40).default(""),
  badge: z.string().trim().max(40).default(""),
  rating: z
    .string()
    .default("")
    .transform((v) => (v === "" ? null : Math.round(Number(v) * 10) / 10))
    .refine((v) => v === null || (v >= 0 && v <= 5), "Rating must be between 0 and 5."),
  description: z.string().trim().max(1000).default(""),
  pros: lines,
  cons: lines,
  layout: z.enum(AFFILIATE_LAYOUTS),
  accentColor: z
    .string()
    .trim()
    .default("")
    .refine((v) => v === "" || /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(v), "Accent colour must be a hex colour like #0e6a3d."),
});

export type ProductState = { error?: string } | undefined;

export async function saveProduct(id: number | null, _prev: ProductState, formData: FormData): Promise<ProductState> {
  await requireCap("edit_pages");
  const parsed = ProductInput.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues.map((i) => i.message).join(" ") };
  const v = parsed.data;
  const values = {
    ...v,
    image: v.image || null,
    imageAlt: v.imageAlt || null,
    price: v.price || null,
    badge: v.badge || null,
    buttonText: v.buttonText || "Check price",
    accentColor: v.accentColor || null,
    updatedAt: new Date(),
  };
  if (id) await db.update(affiliateProducts).set(values).where(eq(affiliateProducts.id, id));
  else [{ id }] = await db.insert(affiliateProducts).values(values).returning({ id: affiliateProducts.id });
  revalidatePath("/", "layout");
  redirect(`/admin/products/${id}/?saved=1`);
}

export async function deleteProducts(formData: FormData) {
  await requireCap("edit_pages");
  const single = Number(formData.get("delete_id"));
  const ids = single ? [single] : String(formData.get("action")) === "delete" ? formData.getAll("ids[]").map(Number).filter(Boolean) : [];
  if (ids.length) await db.delete(affiliateProducts).where(inArray(affiliateProducts.id, ids));
  revalidatePath("/", "layout");
  redirect(`/admin/products/?deleted=${ids.length}`);
}

export async function duplicateProduct(id: number) {
  await requireCap("edit_pages");
  const [p] = await db.select().from(affiliateProducts).where(eq(affiliateProducts.id, id));
  if (!p) redirect("/admin/products/");
  const { id: _old, createdAt: _c, updatedAt: _u, ...rest } = p;
  void _old; void _c; void _u;
  const [copy] = await db.insert(affiliateProducts).values({ ...rest, name: `${p.name} (copy)` }).returning({ id: affiliateProducts.id });
  redirect(`/admin/products/${copy.id}/`);
}

/** How many posts place each product with [product id] or [products ids]. */
export async function productUsage() {
  await requireCap("edit_pages");
  const rows = await db
    .select({ body: posts.body })
    .from(posts)
    .where(and(ne(posts.status, "trash"), ilike(posts.body, "%[product%")));
  const usage = new Map<number, number>();
  for (const r of rows) {
    const ids = new Set<number>();
    for (const m of r.body.matchAll(/\[products?\b[^\]]*?\bids?="([^"]*)"/gi)) {
      for (const id of m[1].split(",")) if (Number(id)) ids.add(Number(id));
    }
    for (const id of ids) usage.set(id, (usage.get(id) ?? 0) + 1);
  }
  return usage;
}
