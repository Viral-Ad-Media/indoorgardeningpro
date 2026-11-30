"use server";
import { and, count, desc, eq, ilike, isNull, isNotNull, like, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { media } from "@/db/schema";
import { ALLOWED_TYPES, MAX_UPLOAD_BYTES, mediaUrl, UPLOAD_CHUNK_BYTES } from "@/lib/media-url";
import { can } from "@/lib/roles";
import { requireCap } from "@/lib/session";

export type MediaItem = {
  id: number;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  title: string;
  alt: string;
  caption: string;
  createdAt: string;
};

const cols = {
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
};

function toItem(r: { [K in keyof typeof cols]: unknown }): MediaItem {
  const row = r as unknown as Omit<MediaItem, "url" | "createdAt"> & { path: string | null; createdAt: Date };
  return { ...row, url: mediaUrl(row), createdAt: row.createdAt.toISOString() };
}

const PAGE = 60;

export async function listMediaLibrary(opts: { search?: string; type?: string; page?: number } = {}) {
  await requireCap("upload_files");
  const where = and(
    // Only finished uploads (stored ones have data, shipped ones have a path).
    or(isNotNull(media.path), sql`octet_length(${media.data}) = ${media.size}`),
    opts.search ? or(ilike(media.filename, `%${opts.search}%`), ilike(media.title, `%${opts.search}%`), ilike(media.alt, `%${opts.search}%`)) : undefined,
    opts.type === "image" ? like(media.mimeType, "image/%") : opts.type === "video" ? like(media.mimeType, "video/%") : opts.type === "other" ? sql`${media.mimeType} not like 'image/%'` : undefined,
  );
  const page = Math.max(1, opts.page ?? 1);
  const [rows, [{ total }]] = await Promise.all([
    db.select(cols).from(media).where(where).orderBy(desc(media.createdAt), desc(media.id)).limit(PAGE).offset((page - 1) * PAGE),
    db.select({ total: count() }).from(media).where(where),
  ]);
  return { items: rows.map(toItem), total, pages: Math.max(1, Math.ceil(total / PAGE)) };
}

function cleanName(name: string) {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "file";
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "") : "";
  return ext ? `${base}.${ext}` : base;
}

/**
 * Large files are uploaded in chunks: start, send each chunk, finish.
 * Each request stays under the 4.5 MB serverless request limit.
 */
export async function startUpload(meta: { filename: string; mimeType: string; size: number; width?: number; height?: number; replaceId?: number }) {
  const session = await requireCap("upload_files");
  if (!ALLOWED_TYPES.includes(meta.mimeType)) return { error: `Sorry, ${meta.mimeType || "this file type"} is not allowed.` };
  if (meta.size <= 0 || meta.size > MAX_UPLOAD_BYTES) return { error: `Files must be smaller than ${MAX_UPLOAD_BYTES / 1024 / 1024} MB.` };
  const filename = cleanName(meta.filename);
  if (meta.replaceId) {
    // Image editor save: replace the stored bytes and give the file a new name so caches refresh.
    const [row] = await db.select({ id: media.id, path: media.path, filename: media.filename }).from(media).where(eq(media.id, meta.replaceId));
    if (!row) return { error: "File not found." };
    const edited = filename.replace(/(-e\d+)?(\.[a-z0-9]+)?$/, (_m, _e, ext) => `-e${Date.now().toString().slice(-8)}${ext ?? ""}`);
    await db
      .update(media)
      .set({ data: sql`''::bytea`, path: null, filename: edited, mimeType: meta.mimeType, size: meta.size, width: meta.width ?? null, height: meta.height ?? null })
      .where(eq(media.id, row.id));
    return { id: row.id };
  }
  const [row] = await db
    .insert(media)
    .values({
      filename,
      mimeType: meta.mimeType,
      size: meta.size,
      width: meta.width ?? null,
      height: meta.height ?? null,
      title: filename.replace(/\.[a-z0-9]+$/, "").replace(/-/g, " "),
      data: sql`''::bytea`,
      authorId: session.user.id,
    })
    .returning({ id: media.id });
  return { id: row.id };
}

export async function uploadChunk(formData: FormData) {
  await requireCap("upload_files");
  const id = Number(formData.get("id"));
  const chunk = formData.get("chunk");
  if (!Number.isInteger(id) || !(chunk instanceof Blob) || chunk.size > UPLOAD_CHUNK_BYTES + 1024) return { error: "Bad chunk." };
  const hex = Buffer.from(await chunk.arrayBuffer()).toString("hex");
  const [row] = await db
    .update(media)
    .set({ data: sql`coalesce(${media.data}, ''::bytea) || decode(${hex}, 'hex')` })
    .where(and(eq(media.id, id), isNull(media.path), sql`octet_length(coalesce(${media.data}, ''::bytea)) + ${chunk.size} <= ${media.size}`))
    .returning({ id: media.id });
  return row ? { ok: true } : { error: "Upload failed." };
}

export async function finishUpload(id: number): Promise<{ item?: MediaItem; error?: string }> {
  await requireCap("upload_files");
  const [row] = await db
    .select({ ...cols, stored: sql<number>`octet_length(${media.data})` })
    .from(media)
    .where(eq(media.id, id));
  if (!row) return { error: "Upload failed." };
  if (Number(row.stored) !== row.size) {
    await db.delete(media).where(eq(media.id, id));
    return { error: "Upload was incomplete. Please try again." };
  }
  revalidatePath("/admin/media/");
  return { item: toItem(row) };
}

export async function updateMedia(id: number, fields: { title: string; alt: string; caption: string }) {
  await requireCap("upload_files");
  await db
    .update(media)
    .set({ title: fields.title.slice(0, 200), alt: fields.alt.slice(0, 300), caption: fields.caption.slice(0, 1000) })
    .where(eq(media.id, id));
  revalidatePath("/admin/media/");
  return { ok: true };
}

export async function deleteMedia(id: number) {
  const session = await requireCap("upload_files");
  const [row] = await db.select({ authorId: media.authorId }).from(media).where(eq(media.id, id));
  if (row && (row.authorId === session.user.id || can(session.user, "edit_others_posts"))) {
    await db.delete(media).where(eq(media.id, id));
  }
  revalidatePath("/admin/media/");
  redirect("/admin/media/?deleted=1");
}
