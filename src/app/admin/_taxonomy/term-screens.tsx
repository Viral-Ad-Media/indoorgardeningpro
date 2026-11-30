import { count, eq, ilike } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { categories, posts, postTags, tags } from "@/db/schema";
import { requireCap } from "@/lib/session";
import { CheckAll } from "../_components/bulk-actions";
import { Notice } from "../_components/ui";
import { deleteTerms, saveTerm } from "./actions";

type Tax = "category" | "tag";
const LABEL = { category: ["Category", "Categories"], tag: ["Tag", "Tags"] } as const;

async function termsWithCounts(tax: Tax, s?: string) {
  if (tax === "category") {
    return db
      .select({ id: categories.id, name: categories.name, slug: categories.slug, description: categories.description, n: count(posts.id) })
      .from(categories)
      .leftJoin(posts, eq(posts.categoryId, categories.id))
      .where(s ? ilike(categories.name, `%${s}%`) : undefined)
      .groupBy(categories.id)
      .orderBy(categories.sortOrder, categories.name);
  }
  return db
    .select({ id: tags.id, name: tags.name, slug: tags.slug, description: tags.description, n: count(postTags.postId) })
    .from(tags)
    .leftJoin(postTags, eq(postTags.tagId, tags.id))
    .where(s ? ilike(tags.name, `%${s}%`) : undefined)
    .groupBy(tags.id)
    .orderBy(tags.name);
}

const MESSAGES: Record<string, string> = { added: "added.", updated: "updated.", deleted: "deleted." };

export async function TermList({ tax, sp }: { tax: Tax; sp: Record<string, string | undefined> }) {
  await requireCap("manage_categories");
  const [one, many] = LABEL[tax];
  const rows = await termsWithCounts(tax, sp.s);
  const base = tax === "category" ? "/admin/categories/" : "/admin/tags/";
  const postsFilter = (id: number, slug: string) => (tax === "category" ? `/admin/posts/?cat=${id}` : `/admin/posts/?tag=${slug}`);
  return (
    <div className="wrap nosubsub">
      <h1 className="wp-heading-inline">{many}</h1>
      <hr className="wp-header-end" />
      {sp.message && MESSAGES[sp.message] && <Notice>{sp.message === "deleted" && Number(sp.n) > 1 ? `${many} deleted.` : `${one} ${MESSAGES[sp.message]}`}</Notice>}
      {sp.error === "exists" && <Notice type="error">A {one.toLowerCase()} with that name or slug already exists.</Notice>}
      {sp.error === "empty" && <Notice type="error">A name is required for this {one.toLowerCase()}.</Notice>}
      <form method="get" className="search-box" style={{ marginBottom: 8 }}>
        <input type="search" name="s" defaultValue={sp.s} aria-label={`Search ${many}`} />
        <button className="button">Search {many}</button>
      </form>
      <div className="clear" />
      <div id="col-container">
        <div className="form-wrap">
          <h2>Add New {one}</h2>
          <form action={saveTerm.bind(null, tax, null)}>
            <div className="form-field form-required">
              <label htmlFor="tag-name">Name</label>
              <input name="name" id="tag-name" type="text" required />
              <p>The name is how it appears on your site.</p>
            </div>
            <div className="form-field">
              <label htmlFor="tag-slug">Slug</label>
              <input name="slug" id="tag-slug" type="text" />
              <p>The &ldquo;slug&rdquo; is the URL-friendly version of the name. It is usually all lowercase and contains only letters, numbers, and hyphens.</p>
            </div>
            <div className="form-field">
              <label htmlFor="tag-description">Description</label>
              <textarea name="description" id="tag-description" rows={5} />
              <p>The description is shown on the {one.toLowerCase()} archive page and used as its meta description.</p>
            </div>
            <p className="submit">
              <button className="button button-primary">Add New {one}</button>
            </p>
          </form>
        </div>
        <div>
          <form action={deleteTerms.bind(null, tax)}>
            <div className="tablenav top">
              <div className="actions bulkactions">
                <select name="action" aria-label="Select bulk action" defaultValue="-1">
                  <option value="-1">Bulk actions</option>
                  <option value="delete">Delete</option>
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
                  <th className="column-name">Name</th>
                  <th className="column-description">Description</th>
                  <th className="column-slug">Slug</th>
                  <th className="column-count">Count</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 && (
                  <tr className="no-items">
                    <td colSpan={5}>No {many.toLowerCase()} found.</td>
                  </tr>
                )}
                {rows.map((r) => (
                  <tr key={r.id}>
                    <th className="check-column">
                      <input type="checkbox" name="ids[]" value={r.id} aria-label={`Select ${r.name}`} />
                    </th>
                    <td className="column-name">
                      <strong>
                        <Link className="row-title" href={`${base}${r.id}/`}>{r.name}</Link>
                      </strong>
                      <div className="row-actions">
                        <span className="edit"><Link href={`${base}${r.id}/`}>Edit</Link></span>{" | "}
                        <span className="delete">
                          <button className="button-link" name="delete_id" value={r.id}>Delete</button>
                        </span>
                        {tax === "category" && (
                          <>
                            {" | "}
                            <span className="view"><Link href={`/${r.slug}/`} target="_blank">View</Link></span>
                          </>
                        )}
                      </div>
                    </td>
                    <td className="column-description">{r.description || <span aria-hidden="true">—</span>}</td>
                    <td className="column-slug">{r.slug}</td>
                    <td className="column-count">
                      <Link href={postsFilter(r.id, r.slug)}>{r.n}</Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </form>
          <p className="description" style={{ marginTop: 12 }}>
            Deleting a {one.toLowerCase()} does not delete the posts in it. {tax === "category" ? "They become Uncategorized." : ""} To move many posts at once, use Bulk Edit on the{" "}
            <Link href="/admin/posts/">Posts</Link> screen.
          </p>
        </div>
      </div>
    </div>
  );
}

export async function TermEdit({ tax, id }: { tax: Tax; id: number }) {
  await requireCap("manage_categories");
  const [one] = LABEL[tax];
  const t = tax === "category" ? categories : tags;
  const [row] = await db.select({ id: t.id, name: t.name, slug: t.slug, description: t.description }).from(t).where(eq(t.id, id));
  if (!row) notFound();
  const base = tax === "category" ? "/admin/categories/" : "/admin/tags/";
  return (
    <div className="wrap">
      <h1>Edit {one}</h1>
      <form action={saveTerm.bind(null, tax, row.id)}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr>
              <th scope="row"><label htmlFor="name">Name</label></th>
              <td>
                <input name="name" id="name" type="text" defaultValue={row.name} className="regular-text" required />
                <p className="description">The name is how it appears on your site.</p>
              </td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="slug">Slug</label></th>
              <td>
                <input name="slug" id="slug" type="text" defaultValue={row.slug} className="regular-text" />
                <p className="description">Changing a category slug changes its URL. Add a redirect in Rank Math SEO › Redirections for the old one.</p>
              </td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="description">Description</label></th>
              <td>
                <textarea name="description" id="description" rows={5} className="large-text" defaultValue={row.description} />
              </td>
            </tr>
          </tbody>
        </table>
        <div className="edit-tag-actions" style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <button className="button button-primary">Update</button>
          <button className="button-link button-link-delete" formAction={deleteTerms.bind(null, tax)} name="delete_id" value={row.id}>
            Delete
          </button>
          <a href={base}>Back to list</a>
        </div>
      </form>
    </div>
  );
}
