import { buildExport, EXPORT_KINDS, type ExportKind } from "@/lib/admin/transfer";
import { requireCap } from "@/lib/session";

export async function GET(req: Request) {
  await requireCap("manage_options");
  const params = new URL(req.url).searchParams.getAll("kind");
  const kinds = (params.length ? params : EXPORT_KINDS).filter((k): k is ExportKind => (EXPORT_KINDS as readonly string[]).includes(k));
  const data = await buildExport(kinds);
  const stamp = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="indoorgardeningpro-export-${stamp}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
