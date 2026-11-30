import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { affiliateProducts } from "@/db/schema";
import { requireCap } from "@/lib/session";
import { CheckAll } from "../_components/bulk-actions";
import { Notice, PageHeader } from "../_components/ui";
import { deleteProducts, duplicateProduct, productUsage } from "./actions";

export const metadata: Metadata = { title: "Affiliate Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  await requireCap("edit_pages");
  const sp = await searchParams;
  const [rows, usage] = await Promise.all([db.select().from(affiliateProducts).orderBy(desc(affiliateProducts.updatedAt)), productUsage()]);
  return (
    <div className="wrap">
      <PageHeader title="Affiliate Products" action={{ href: "/admin/products/new/", label: "Add New Product" }} />
      {sp.deleted && <Notice>{sp.deleted} product{sp.deleted === "1" ? "" : "s"} deleted.</Notice>}
      <p className="description">
        Place a product in any post with its shortcode on its own line, or use the <strong>Affiliate product</strong> menu above the editor. Several products in
        a comparison grid: <code>[products ids=&quot;1,2,3&quot;]</code>. Product links are marked <code>rel=&quot;sponsored nofollow&quot;</code>.
      </p>
      <form action={deleteProducts}>
        <div className="tablenav top">
          <div className="actions bulkactions">
            <select name="action" defaultValue="-1" aria-label="Select bulk action">
              <option value="-1">Bulk actions</option>
              <option value="delete">Delete permanently</option>
            </select>
            <button className="button action">Apply</button>
          </div>
          <div className="tablenav-pages">
            <span className="displaying-num">{rows.length} items</span>
          </div>
        </div>
        <table className="wp-list-table widefat fixed striped">
          <thead>
            <tr>
              <td className="check-column"><CheckAll /></td>
              <th style={{ width: 70 }}>Image</th>
              <th className="column-title">Product</th>
              <th style={{ width: "12%" }}>Price</th>
              <th style={{ width: "12%" }}>Design</th>
              <th style={{ width: "18%" }}>Shortcode</th>
              <th className="column-count">Used in</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr className="no-items">
                <td colSpan={7}>No products yet. <Link href="/admin/products/new/">Add your first affiliate product</Link>.</td>
              </tr>
            )}
            {rows.map((p) => (
              <tr key={p.id}>
                <th className="check-column"><input type="checkbox" name="ids[]" value={p.id} aria-label={`Select ${p.name}`} /></th>
                <td>
                  {p.image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={p.image} alt="" style={{ width: 50, height: 50, objectFit: "contain", background: "#fff", border: "1px solid #dcdcde" }} />
                  ) : (
                    "—"
                  )}
                </td>
                <td className="column-title">
                  <strong>
                    <Link className="row-title" href={`/admin/products/${p.id}/`}>{p.name}</Link>
                    {p.badge && <span className="post-state"> — {p.badge}</span>}
                  </strong>
                  <div className="row-actions">
                    <span className="edit"><Link href={`/admin/products/${p.id}/`}>Edit</Link></span>{" | "}
                    <span><button className="button-link" formAction={duplicateProduct.bind(null, p.id)}>Duplicate</button></span>{" | "}
                    <span><a href={p.url} target="_blank" rel="noreferrer nofollow">Visit link</a></span>{" | "}
                    <span className="delete"><button className="button-link" name="delete_id" value={p.id}>Delete Permanently</button></span>
                  </div>
                </td>
                <td>{p.price ?? "—"}</td>
                <td style={{ textTransform: "capitalize" }}>
                  {p.accentColor && <span style={{ display: "inline-block", width: 12, height: 12, borderRadius: 3, background: p.accentColor, marginRight: 6, verticalAlign: "middle" }} />}
                  {p.layout}
                </td>
                <td><code>[product id=&quot;{p.id}&quot;]</code></td>
                <td className="column-count">{usage.get(p.id) ?? 0}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
