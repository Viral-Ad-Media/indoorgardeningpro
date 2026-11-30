import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/db";
import { media, user } from "@/db/schema";
import { mediaUrl } from "@/lib/media-url";
import { requireCap } from "@/lib/session";
import { AttachmentEditor } from "./attachment-editor";

export const metadata: Metadata = { title: "Edit Media" };

export default async function EditMedia({ params }: { params: Promise<{ id: string }> }) {
  await requireCap("upload_files");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const [row] = await db
    .select({
      id: media.id,
      filename: media.filename,
      path: media.path,
      mimeType: media.mimeType,
      size: media.size,
      width: media.width,
      height: media.height,
      title: media.title,
      alt: media.alt,
      caption: media.caption,
      createdAt: media.createdAt,
      author: user.name,
    })
    .from(media)
    .leftJoin(user, eq(user.id, media.authorId))
    .where(eq(media.id, id));
  if (!row) notFound();
  return (
    <div className="wrap">
      <h1>Edit Media</h1>
      <AttachmentEditor item={{ ...row, url: mediaUrl(row), createdAt: row.createdAt.toISOString() }} />
    </div>
  );
}
