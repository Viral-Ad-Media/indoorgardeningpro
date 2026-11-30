"use server";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { redirects } from "@/db/schema";
import { clearRedirectCache, normalizeSource } from "@/lib/redirects";
import { requireCap } from "@/lib/session";

const CODES = [301, 302, 307, 410];

export async function saveRedirect(fd: FormData) {
  await requireCap("edit_others_posts");
  const id = Number(fd.get("id")) || null;
  const source = normalizeSource(String(fd.get("source") ?? ""));
  const statusCode = CODES.includes(Number(fd.get("statusCode"))) ? Number(fd.get("statusCode")) : 301;
  let destination = String(fd.get("destination") ?? "").trim();
  const back = id ? `/admin/redirects/?edit=${id}` : "/admin/redirects/";
  if (source === "/") redirect(`${back}${id ? "&" : "?"}error=source`);
  if (statusCode !== 410) {
    if (!destination.startsWith("/") && !/^https?:\/\//i.test(destination)) redirect(`${back}${id ? "&" : "?"}error=destination`);
    if (destination.startsWith("/")) destination = normalizeSource(destination);
    if (destination === source) redirect(`${back}${id ? "&" : "?"}error=loop`);
  } else destination = "";
  const enabled = fd.get("enabled") !== "off";
  try {
    if (id) await db.update(redirects).set({ source, destination, statusCode, enabled }).where(eq(redirects.id, id));
    else await db.insert(redirects).values({ source, destination, statusCode, enabled });
  } catch {
    redirect(`${back}${id ? "&" : "?"}error=duplicate`);
  }
  clearRedirectCache();
  revalidatePath("/admin/redirects/");
  redirect(`/admin/redirects/?saved=1`);
}

export async function bulkRedirects(fd: FormData) {
  await requireCap("edit_others_posts");
  const ids = fd.getAll("ids").map(Number).filter(Boolean);
  const action = String(fd.get("action") || fd.get("action2") || "");
  if (ids.length) {
    if (action === "delete") await db.delete(redirects).where(inArray(redirects.id, ids));
    if (action === "activate") await db.update(redirects).set({ enabled: true }).where(inArray(redirects.id, ids));
    if (action === "deactivate") await db.update(redirects).set({ enabled: false }).where(inArray(redirects.id, ids));
    if (action === "reset") await db.update(redirects).set({ hits: 0, lastHitAt: null }).where(inArray(redirects.id, ids));
  }
  clearRedirectCache();
  revalidatePath("/admin/redirects/");
  redirect(`/admin/redirects/?done=${ids.length}`);
}

export async function deleteRedirect(id: number) {
  await requireCap("edit_others_posts");
  await db.delete(redirects).where(eq(redirects.id, id));
  clearRedirectCache();
  revalidatePath("/admin/redirects/");
  redirect(`/admin/redirects/?done=1`);
}
