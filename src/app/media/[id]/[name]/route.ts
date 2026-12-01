import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { media } from "@/db/schema";

/** Serves files uploaded through the admin media library. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) return new Response("Not found", { status: 404 });
  const [row] = await db
    .select({ mimeType: media.mimeType, path: media.path, size: media.size, b64: sql<string | null>`encode(${media.data}, 'base64')` })
    .from(media)
    .where(eq(media.id, id));
  if (!row) return new Response("Not found", { status: 404 });
  if (row.path) return Response.redirect(new URL(row.path, _req.url), 308);
  const bytes = Buffer.from((row.b64 ?? "").replace(/\s/g, ""), "base64");
  if (bytes.length !== row.size) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": row.mimeType,
      "Content-Length": String(bytes.length),
      "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      "X-Content-Type-Options": "nosniff",
      ...(row.mimeType === "image/svg+xml" ? { "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" } : {}),
    },
  });
}
