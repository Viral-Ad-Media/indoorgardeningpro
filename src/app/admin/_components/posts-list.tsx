import Link from "next/link";
import { getCategories } from "@/lib/content";
import { listAdminPosts, postMonths, statusCounts, type ListParams } from "@/lib/admin/posts";
import { can } from "@/lib/roles";
import type { AdminSession } from "@/lib/session";
import { bulkPosts, deletePostPermanently, emptyTrash, setPostStatus } from "../actions";
import { BulkActions, CheckAll } from "./bulk-actions";
import { Notice, PageHeader, qs, ScoreBadge, TablePages, wpDate } from "./ui";

const STATUS_LABEL: Record<string, string> = { draft: "Draft", pending: "Pending", published: "Published", trash: "Trash" };
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export async function PostsList({
  type,
  params,
  session,
}: {
  type: "post" | "page";
  params: Record<string, string | undefined>;
  session: AdminSession;
}) {
  const base = type === "page" ? "/admin/pages/" : "/admin/posts/";
  const own = can(session.user, "edit_others_posts") ? undefined : session.user.id;
  const listParams: ListParams = { ...params, type, authorOnly: own };
  const [{ rows, total, page, pages }, counts, months, cats] = await Promise.all([
    listAdminPosts(listParams),
    statusCounts(type, own),
    postMonths(type),
    type === "post" ? getCategories() : Promise.resolve([]),
  ]);
  const status = params.status ?? "all";
  const isTrash = status === "trash";
  const noun = type === "page" ? "Page" : "Post";
  const plural = type === "page" ? "Pages" : "Posts";
  const back = qs(base, params, { trashed: undefined, untrashed: undefined, deleted: undefined, bulk: undefined, n: undefined });

  const sortLink = (key: string, label: string) => {
    const active = params.orderby === key || (!params.orderby && key === "date");
    const order = active && (params.order ?? "desc") === "desc" ? "asc" : "desc";
    return (
      <Link href={qs(base, params, { orderby: key, order, paged: undefined })}>
        <span>{label}</span>
        <span className="sorting-indicator">{active ? ((params.order ?? "desc") === "desc" ? "▼" : "▲") : "▲▼"}</span>
      </Link>
    );
  };

  const statuses: [string, string, number][] = [
    ["all", "All", counts.all],
    ["published", "Published", counts.published],
    ["draft", "Drafts", counts.draft],
    ["pending", "Pending", counts.pending],
    ["trash", "Trash", counts.trash],
  ];

  const header = (suffix: string) => (
    <tr>
      <td className="check-column">
        <CheckAll />
      </td>
      <th scope="col" className={`column-title ${params.orderby === "title" ? "sorted" : ""}`}>{sortLink("title", "Title")}</th>
      <th scope="col" className="column-author">Author</th>
      {type === "post" && <th scope="col" className="column-categories">Categories</th>}
      {type === "post" && <th scope="col" className="column-tags">Tags</th>}
      <th scope="col" className={`column-seo ${params.orderby === "seo" ? "sorted" : ""}`} key={`seo${suffix}`}>{sortLink("seo", "SEO Details")}</th>
      <th scope="col" className={`column-date ${!params.orderby || params.orderby === "date" ? "sorted" : ""}`}>{sortLink("date", "Date")}</th>
    </tr>
  );

  return (
    <div className="wrap">
      <PageHeader title={plural} action={{ href: `${base}new/`, label: `Add New ${noun}` }} />
      {params.s && <span className="subtitle" style={{ paddingLeft: 10, color: "#50575e" }}>Search results for: <strong>{params.s}</strong></span>}
      {params.trashed && <Notice>1 {noun.toLowerCase()} moved to the Trash.</Notice>}
      {params.untrashed && <Notice>1 {noun.toLowerCase()} restored from the Trash.</Notice>}
      {params.deleted && <Notice>{params.deleted === "all" ? "Trash emptied." : `1 ${noun.toLowerCase()} permanently deleted.`}</Notice>}
      {params.bulk && <Notice>{params.n} {Number(params.n) === 1 ? noun.toLowerCase() : plural.toLowerCase()} updated.</Notice>}

      <ul className="subsubsub">
        {statuses
          .filter(([key, , n]) => key === "all" || n > 0)
          .map(([key, label, n], i, arr) => (
            <li key={key}>
              <Link href={qs(base, {}, { status: key === "all" ? undefined : key })} className={status === key ? "current" : ""}>
                {label} <span className="count">({n})</span>
              </Link>
              {i < arr.length - 1 && " | "}
            </li>
          ))}
      </ul>

      <form method="get" action={base} className="search-box">
        {params.status && <input type="hidden" name="status" value={params.status} />}
        <label className="screen-reader-text" htmlFor="post-search-input">Search {plural}:</label>
        <input type="search" id="post-search-input" name="s" defaultValue={params.s} />
        <button className="button">Search {plural}</button>
      </form>

      <form action={bulkPosts}>
        <input type="hidden" name="back" value={back} />
        <div className="tablenav top">
          <BulkActions trash={isTrash} categories={cats.map((c) => ({ id: c.id, name: c.name }))} canPublish={can(session.user, "publish_posts")} />
          <div className="actions">
            <select name="m" form="filter-form" defaultValue={params.m ?? ""} aria-label="Filter by date">
              <option value="">All dates</option>
              {months.map(({ m }) => (
                <option key={m} value={m}>{MONTHS[Number(m.slice(4)) - 1]} {m.slice(0, 4)}</option>
              ))}
            </select>
            {type === "post" && (
              <select name="cat" form="filter-form" defaultValue={params.cat ?? ""} aria-label="Filter by category">
                <option value="">All Categories</option>
                {cats.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            <button type="submit" form="filter-form" className="button">Filter</button>
            {isTrash && counts.trash > 0 && can(session.user, "edit_others_posts") && (
              <button type="submit" formAction={emptyTrash.bind(null, type)} className="button">Empty Trash</button>
            )}
          </div>
          <TablePages total={total} page={page} pages={pages} href={(p) => qs(base, params, { paged: p })} />
        </div>

        <table className="wp-list-table widefat fixed striped table-view-list">
          <thead>{header("h")}</thead>
          <tbody>
            {rows.length === 0 && (
              <tr className="no-items">
                <td colSpan={type === "post" ? 7 : 5}>No {plural.toLowerCase()} found{isTrash ? " in Trash" : ""}.</td>
              </tr>
            )}
            {rows.map((r) => {
              const edit = `${base}${r.id}/`;
              return (
                <tr key={r.id}>
                  <th scope="row" className="check-column">
                    <input type="checkbox" name="post[]" value={r.id} aria-label={`Select ${r.title}`} />
                  </th>
                  <td className="column-title">
                    <strong>
                      {isTrash ? (
                        <span>{r.title}</span>
                      ) : (
                        <Link className="row-title" href={edit}>{r.title}</Link>
                      )}
                      {r.status !== "published" && status !== r.status && <span className="post-state"> — {STATUS_LABEL[r.status]}</span>}
                      {r.noindex && <span className="post-state"> — noindex</span>}
                    </strong>
                    <div className="row-actions">
                      {isTrash ? (
                        <>
                          <span className="untrash">
                            <button type="submit" className="button-link" formAction={setPostStatus.bind(null, r.id, "draft", back)}>Restore</button>
                          </span>{" | "}
                          <span className="delete">
                            <button type="submit" className="button-link" formAction={deletePostPermanently.bind(null, r.id, back)}>Delete Permanently</button>
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="edit"><Link href={edit}>Edit</Link></span>{" | "}
                          <span className="trash">
                            <button type="submit" className="button-link" formAction={setPostStatus.bind(null, r.id, "trash", back)}>Trash</button>
                          </span>{" | "}
                          <span className="view">
                            {r.status === "published" ? (
                              <Link href={`/${r.slug}/`} target="_blank">View</Link>
                            ) : (
                              <Link href={`/preview/${r.id}/`} target="_blank">Preview</Link>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="column-author">
                    {r.authorId ? <Link href={qs(base, {}, { author: r.authorId })}>{r.authorName ?? "—"}</Link> : "—"}
                  </td>
                  {type === "post" && (
                    <td className="column-categories">
                      {r.categoryId ? <Link href={qs(base, {}, { cat: String(r.categoryId) })}>{r.categoryName}</Link> : "Uncategorized"}
                    </td>
                  )}
                  {type === "post" && (
                    <td className="column-tags">
                      {r.tags.length
                        ? r.tags.map((t, i) => (
                            <span key={t.slug}>
                              {i > 0 && ", "}
                              <Link href={qs(base, {}, { tag: t.slug })}>{t.name}</Link>
                            </span>
                          ))
                        : "—"}
                    </td>
                  )}
                  <td className="column-seo">
                    <ScoreBadge score={r.seoScore} href={`${edit}#rank-math-metabox`} />
                    <span className="rm-keyword">
                      <strong>Keyword:</strong> {r.focusKeyword ? r.focusKeyword.split(",")[0] : "Not Set"}
                    </span>
                  </td>
                  <td className="column-date">
                    {r.status === "published" ? "Published" : "Last Modified"}
                    <br />
                    {wpDate(r.status === "published" ? r.publishedAt : r.updatedAt)}
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>{header("f")}</tfoot>
        </table>

        <div className="tablenav bottom">
          <TablePages total={total} page={page} pages={pages} href={(p) => qs(base, params, { paged: p })} />
        </div>
      </form>
      <form id="filter-form" method="get" action={base}>
        {params.status && <input type="hidden" name="status" value={params.status} />}
        {params.s && <input type="hidden" name="s" value={params.s} />}
      </form>
    </div>
  );
}
