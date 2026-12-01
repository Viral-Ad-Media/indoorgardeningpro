import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { posts, revisions, user } from "@/db/schema";
import { diffLines } from "@/lib/diff";
import { can } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { restoreRevision } from "../../actions";

export const metadata: Metadata = { title: "Revisions" };

export default async function RevisionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rev?: string }>;
}) {
  const session = await requireCap("edit_posts");
  const id = Number((await params).id);
  const [post] = await db.select().from(posts).where(eq(posts.id, id));
  if (!post) notFound();
  if (post.authorId !== session.user.id && !can(session.user, "edit_others_posts")) notFound();
  const list = await db
    .select({ r: revisions, author: user.name })
    .from(revisions)
    .leftJoin(user, eq(user.id, revisions.authorId))
    .where(and(eq(revisions.postId, id), eq(revisions.autosave, false)))
    .orderBy(desc(revisions.createdAt), desc(revisions.id));
  if (!list.length) notFound();

  const selId = Number((await searchParams).rev) || list[0].r.id;
  const idx = Math.max(0, list.findIndex((x) => x.r.id === selId));
  const sel = list[idx];
  const prev = list[idx + 1];
  const titleDiff = prev && prev.r.title !== sel.r.title;
  const lines = diffLines(prev?.r.body ?? "", sel.r.body);
  const edit = `/admin/${post.type === "page" ? "pages" : "posts"}/${post.id}/`;
  const isCurrent = sel.r.body === post.body && sel.r.title === post.title;

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">
        Compare Revisions of &ldquo;<Link href={edit}>{post.title}</Link>&rdquo;
      </h1>
      <hr className="wp-header-end" />
      <p>
        <Link href={edit}>← Go to editor</Link>
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(0,260px) minmax(0,1fr)", gap: 20 }} className="revisions">
        <div className="postbox" style={{ minWidth: 0 }}>
          <div className="postbox-header">
            <h2 className="hndle">{list.length} revisions</h2>
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, maxHeight: "70vh", overflow: "auto" }}>
            {list.map((x, i) => (
              <li key={x.r.id} style={{ borderBottom: "1px solid #f0f0f1", background: x.r.id === sel.r.id ? "#f0f6fc" : undefined }}>
                <Link href={`?rev=${x.r.id}`} style={{ display: "block", padding: "8px 12px", textDecoration: "none" }}>
                  <strong>{x.author ?? "Unknown"}</strong>
                  {i === 0 ? " (latest)" : ""}
                  <br />
                  <span style={{ color: "#646970" }}>{x.r.createdAt.toLocaleString()}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div style={{ minWidth: 0 }}>
          <div className="postbox">
            <div className="postbox-header" style={{ padding: "0 12px" }}>
              <h2 className="hndle" style={{ paddingLeft: 0 }}>
                {prev ? `From ${prev.r.createdAt.toLocaleString()} to ${sel.r.createdAt.toLocaleString()}` : `First revision, ${sel.r.createdAt.toLocaleString()}`}
              </h2>
              {isCurrent ? (
                <span className="description">Current revision</span>
              ) : (
                <form action={restoreRevision.bind(null, sel.r.id)}>
                  <button className="button button-primary">Restore This Revision</button>
                </form>
              )}
            </div>
            <div className="inside">
              {titleDiff && (
                <p>
                  <strong>Title:</strong> <del style={{ background: "#fcf0f1" }}>{prev.r.title}</del> → <ins style={{ background: "#edfaef" }}>{sel.r.title}</ins>
                </p>
              )}
              <pre style={{ whiteSpace: "pre-wrap", fontFamily: "Consolas, Monaco, monospace", fontSize: 13, lineHeight: 1.6, margin: 0 }}>
                {lines.map((l, i) => (
                  <div
                    key={i}
                    style={{
                      background: l.kind === "add" ? "#edfaef" : l.kind === "del" ? "#fcf0f1" : undefined,
                      color: l.kind === "del" ? "#8a2424" : undefined,
                      textDecoration: l.kind === "del" ? "line-through" : undefined,
                      padding: "0 6px",
                    }}
                  >
                    <span aria-hidden="true" style={{ color: "#a7aaad", userSelect: "none" }}>{l.kind === "add" ? "+ " : l.kind === "del" ? "− " : "  "}</span>
                    {l.text || " "}
                  </div>
                ))}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
