import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { affiliateProducts } from "@/db/schema";
import { requireCap } from "@/lib/session";
import { Notice } from "../../_components/ui";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Edit Product" };

export default async function EditProduct({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requireCap("edit_pages");
  const id = Number((await params).id);
  const [p] = Number.isInteger(id) ? await db.select().from(affiliateProducts).where(eq(affiliateProducts.id, id)) : [];
  if (!p) notFound();
  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Edit Affiliate Product</h1>
      <Link href="/admin/products/new/" className="page-title-action">Add New Product</Link>
      <hr className="wp-header-end" />
      {(await searchParams).saved && <Notice>Product saved. Shortcode: [product id=&quot;{p.id}&quot;]</Notice>}
      <ProductForm
        key={p.updatedAt.toISOString()}
        id={p.id}
        initial={{
          name: p.name,
          image: p.image ?? "",
          imageAlt: p.imageAlt ?? "",
          url: p.url,
          buttonText: p.buttonText,
          price: p.price ?? "",
          badge: p.badge ?? "",
          rating: p.rating === null ? "" : String(p.rating),
          description: p.description,
          pros: p.pros.join("\n"),
          cons: p.cons.join("\n"),
          layout: p.layout,
          accentColor: p.accentColor ?? "",
        }}
      />
    </div>
  );
}
