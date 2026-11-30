"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { importJson, importWxr } from "@/lib/admin/transfer";
import { clearRedirectCache } from "@/lib/redirects";
import { recalculateAllScores } from "@/lib/admin/posts";
import { requireCap } from "@/lib/session";

export async function runImport(fd: FormData) {
  const session = await requireCap("manage_options");
  const file = fd.get("import");
  const overwrite = fd.get("overwrite") === "on";
  if (!(file instanceof File) || file.size === 0) redirect("/admin/import/?error=nofile");
  if (file.size > 3.5 * 1024 * 1024) redirect("/admin/import/?error=size");
  const text = await file.text();
  const isJson = /^\s*[{[]/.test(text);
  const isWxr = text.includes("<rss") && text.includes("wordpress.org/export");
  if (!isJson && !isWxr) redirect("/admin/import/?error=format");
  let report: Awaited<ReturnType<typeof importJson>> | null = null;
  try {
    report = isJson ? await importJson(JSON.parse(text), overwrite, session.user.id) : await importWxr(text, overwrite, session.user.id);
  } catch (e) {
    console.error("Import failed", e);
  }
  if (!report) redirect("/admin/import/?error=parse");
  await recalculateAllScores();
  clearRedirectCache();
  revalidatePath("/", "layout");
  const q = new URLSearchParams({ created: String(report.created), updated: String(report.updated), skipped: String(report.skipped), notes: report.notes.join(" ") });
  redirect(`/admin/import/?${q}`);
}
