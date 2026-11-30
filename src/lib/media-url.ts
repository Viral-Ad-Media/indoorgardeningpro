/** Public URL of a media library item. */
export function mediaUrl(m: { id: number; path: string | null; filename: string }) {
  return m.path ?? `/media/${m.id}/${encodeURIComponent(m.filename)}`;
}

export const MAX_UPLOAD_BYTES = 32 * 1024 * 1024; // 32 MB
/** Uploads are sent in chunks this size, below Vercel's 4.5 MB request limit. */
export const UPLOAD_CHUNK_BYTES = 2.5 * 1024 * 1024;
export const ALLOWED_TYPES = [
  "image/jpeg", "image/png", "image/gif", "image/webp", "image/avif", "image/svg+xml",
  "application/pdf", "video/mp4", "video/webm", "audio/mpeg",
];
