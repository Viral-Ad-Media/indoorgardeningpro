import type { Metadata } from "next";
import Link from "next/link";
import { requireCap } from "@/lib/session";
import { listMediaLibrary } from "./actions";
import { Notice, PageHeader, qs, TablePages } from "../_components/ui";

export const metadata: Metadata = { title: "Media Library" };

export default async function MediaLibrary({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireCap("upload_files");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.paged) || 1);
  const { items, total, pages } = await listMediaLibrary({ search: sp.s, type: sp.type, page });
  return (
    <div className="wrap">
      <PageHeader title="Media Library" action={{ href: "/admin/media/new/", label: "Add New Media File" }} />
      {sp.deleted && <Notice>Media file permanently deleted.</Notice>}
      <form method="get" className="wp-filter">
        <div style={{ display: "flex", gap: 6 }}>
          <select name="type" defaultValue={sp.type ?? ""} aria-label="Filter by type">
            <option value="">All media items</option>
            <option value="image">Images</option>
            <option value="video">Video</option>
            <option value="other">Documents and audio</option>
          </select>
          <button className="button">Filter</button>
        </div>
        <input type="search" name="s" defaultValue={sp.s} placeholder="Search media…" aria-label="Search media" />
      </form>
      {items.length === 0 ? (
        <p>No media files found.</p>
      ) : (
        <ul className="attachments">
          {items.map((m) => (
            <li key={m.id} className="attachment">
              <Link href={`/admin/media/${m.id}/`} aria-label={m.title || m.filename}>
                {m.mimeType.startsWith("image/") ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={m.url} alt="" loading="lazy" />
                ) : (
                  <span style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", padding: 8, fontSize: 12, textAlign: "center" }}>
                    {m.filename}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <div className="tablenav bottom">
        <TablePages total={total} page={page} pages={pages} noun="media item" href={(p) => qs("/admin/media/", sp, { paged: p })} />
      </div>
    </div>
  );
}
