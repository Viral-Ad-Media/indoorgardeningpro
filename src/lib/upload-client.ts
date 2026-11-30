"use client";
import { finishUpload, startUpload, uploadChunk, type MediaItem } from "@/app/admin/media/actions";
import { UPLOAD_CHUNK_BYTES } from "./media-url";

function imageSize(file: Blob): Promise<{ width?: number; height?: number }> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml") return Promise.resolve({});
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(url);
    };
    img.onerror = () => resolve({});
    img.src = url;
  });
}

/** Uploads a file to the media library in chunks, reporting progress 0-1. */
export async function uploadToLibrary(
  file: File | Blob,
  opts: { filename?: string; replaceId?: number; onProgress?: (p: number) => void } = {},
): Promise<MediaItem> {
  const filename = opts.filename ?? (file instanceof File ? file.name : "image.png");
  const dims = await imageSize(file);
  const started = await startUpload({ filename, mimeType: file.type, size: file.size, ...dims, replaceId: opts.replaceId });
  if ("error" in started && started.error) throw new Error(started.error);
  const id = (started as { id: number }).id;
  for (let offset = 0; offset < file.size; offset += UPLOAD_CHUNK_BYTES) {
    const fd = new FormData();
    fd.set("id", String(id));
    fd.set("chunk", file.slice(offset, offset + UPLOAD_CHUNK_BYTES));
    const r = await uploadChunk(fd);
    if ("error" in r && r.error) throw new Error(r.error);
    opts.onProgress?.(Math.min(1, (offset + UPLOAD_CHUNK_BYTES) / file.size));
  }
  const done = await finishUpload(id);
  if (!done.item) throw new Error(done.error ?? "Upload failed.");
  return done.item;
}
