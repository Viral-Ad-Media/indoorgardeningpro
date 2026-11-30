import { desc, eq, ilike, or } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { redirects } from "@/db/schema";
import { requireCap } from "@/lib/session";
import { CheckAll } from "../_components/bulk-actions";
import { Notice, wpDate } from "../_components/ui";
import { bulkRedirects, deleteRedirect, saveRedirect } from "./actions";

export const metadata: Metadata = { title: "Redirections" };

const ERRORS: Record<string, string> = {
  source: "Enter the old URL to redirect from.",
  destination: "The destination must start with / or https://.",
  loop: "A redirect cannot point to itself.",
  duplicate: "A redirect for that source URL already exists.",
};

export default async function Redirections({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string; new?: string; saved?: string; done?: string; error?: string; s?: string }>;
}) {
  await requireCap("edit_others_posts");
  const sp = await searchParams;
  const q = sp.s?.trim();
  const rows = await db
    .select()
    .from(redirects)
    .where(q ? or(ilike(redirects.source, `%${q}%`), ilike(redirects.destination, `%${q}%`)) : undefined)
    .orderBy(desc(redirects.createdAt));
  const editing = sp.edit ? (await db.select().from(redirects).where(eq(redirects.id, Number(sp.edit))))[0] : undefined;
  const showForm = Boolean(editing || sp.new || sp.error);

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Redirections</h1>
      <Link href="/admin/redirects/?new=1" className="page-title-action">Add New</Link>
      <hr className="wp-header-end" />
      {sp.saved && <Notice>Redirection saved.</Notice>}
      {sp.done && <Notice>{sp.done} redirection{sp.done === "1" ? "" : "s"} updated.</Notice>}
      {sp.error && <Notice type="error">{ERRORS[sp.error] ?? "Could not save the redirection."}</Notice>}

      {showForm && (
        <div className="postbox" style={{ marginTop: 16 }}>
          <div className="postbox-header"><h2 className="hndle">{editing ? "Edit Redirection" : "Add New Redirection"}</h2></div>
          <div className="inside">
            <form action={saveRedirect}>
              {editing && <input type="hidden" name="id" value={editing.id} />}
              <table className="form-table" role="presentation">
                <tbody>
                  <tr>
                    <th scope="row"><label htmlFor="r-source">Source URL</label></th>
                    <td>
                      <input id="r-source" name="source" className="large-text" required defaultValue={editing?.source} placeholder="/old-post-slug/" />
                      <p className="description">The old path. Full URLs are trimmed to their path.</p>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row"><label htmlFor="r-dest">Destination URL</label></th>
                    <td>
                      <input id="r-dest" name="destination" className="large-text" defaultValue={editing?.destination} placeholder="/new-post-slug/ or https://…" />
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Redirection Type</th>
                    <td>
                      <fieldset>
                        {[
                          [301, "301 Permanent Move"],
                          [302, "302 Temporary Move"],
                        ].map(([code, label]) => (
                          <label key={code} style={{ display: "block" }}>
                            <input type="radio" name="statusCode" value={code} defaultChecked={(editing?.statusCode ?? 301) === code} /> {label}
                          </label>
                        ))}
                      </fieldset>
                      <p className="description">Redirects apply to URLs that no longer have a post or page. They are sent as 308 and 307, which search engines treat the same as 301 and 302.</p>
                    </td>
                  </tr>
                  <tr>
                    <th scope="row">Status</th>
                    <td>
                      <label><input type="radio" name="enabled" value="on" defaultChecked={editing?.enabled ?? true} /> Active</label>{" "}
                      <label><input type="radio" name="enabled" value="off" defaultChecked={editing ? !editing.enabled : false} /> Inactive</label>
                    </td>
                  </tr>
                </tbody>
              </table>
              <p className="submit" style={{ display: "flex", gap: 8 }}>
                <button className="button button-primary">{editing ? "Update Redirection" : "Add Redirection"}</button>
                <Link href="/admin/redirects/" className="button">Cancel</Link>
              </p>
            </form>
          </div>
        </div>
      )}

      <form method="get" className="search-box">
        <label className="screen-reader-text" htmlFor="redirect-search">Search Redirections</label>
        <input type="search" id="redirect-search" name="s" defaultValue={q} />
        <button className="button">Search</button>
      </form>

      <form action={bulkRedirects}>
        <div className="tablenav top">
          <div className="actions bulkactions">
            <select name="action" defaultValue="-1" aria-label="Bulk actions">
              <option value="-1">Bulk actions</option>
              <option value="activate">Activate</option>
              <option value="deactivate">Deactivate</option>
              <option value="reset">Reset hits</option>
              <option value="delete">Delete</option>
            </select>
            <button className="button action">Apply</button>
          </div>
          <div className="tablenav-pages one-page"><span className="displaying-num">{rows.length} items</span></div>
        </div>
        <table className="wp-list-table widefat striped">
          <thead>
            <tr>
              <td className="manage-column column-cb check-column"><CheckAll /></td>
              <th scope="col">From</th>
              <th scope="col">To</th>
              <th scope="col" style={{ width: 80 }}>Type</th>
              <th scope="col" style={{ width: 70 }}>Hits</th>
              <th scope="col" style={{ width: 150 }}>Last accessed</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr className="no-items"><td colSpan={6}>No redirections found. Use Add New to send an old URL to a new one.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className={r.enabled ? "" : "inactive"}>
                <th scope="row" className="check-column"><input type="checkbox" name="ids" value={r.id} aria-label={`Select ${r.source}`} /></th>
                <td>
                  <strong><Link href={`/admin/redirects/?edit=${r.id}`}>{r.source}</Link></strong>
                  {!r.enabled && <span className="post-state"> — Inactive</span>}
                  <div className="row-actions">
                    <span className="edit"><Link href={`/admin/redirects/?edit=${r.id}`}>Edit</Link> | </span>
                    <span className="trash"><button formAction={deleteRedirect.bind(null, r.id)} className="button-link submitdelete">Delete</button></span>
                  </div>
                </td>
                <td style={{ wordBreak: "break-all" }}>{r.destination}</td>
                <td>{r.statusCode === 302 || r.statusCode === 307 ? 302 : 301}</td>
                <td>{r.hits}</td>
                <td>{r.lastHitAt ? wpDate(r.lastHitAt) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </form>
    </div>
  );
}
