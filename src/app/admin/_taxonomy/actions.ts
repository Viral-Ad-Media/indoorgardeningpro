"use server";
import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { categories, tags } from "@/db/schema";
import { slugify } from "@/lib/markdown";
import { requireCap } from "@/lib/session";

type Tax = "category" | "tag";
const table = (t: Tax) => (t === "category" ? categories : tags);
const base = (t: Tax) => (t === "category" ? "/admin/categories/" : "/admin/tags/");

export async function saveTerm(tax: Tax, id: number | null, formData: FormData) {
  await requireCap("manage_categories");
  const name = String(formData.get("name") ?? "").trim().slice(0, 100);
  const slug = slugify(String(formData.get("slug") ?? "") || name);
  const description = String(formData.get("description") ?? "").trim().slice(0, 1000);
  if (!name || !slug) redirect(`${base(tax)}?error=empty`);
  const t = table(tax);
  try {
    if (id) await db.update(t).set({ name, slug, description }).where(eq(t.id, id));
    else await db.insert(t).values({ name, slug, description });
  } catch (e) {
    if (/unique/i.test(String(e)) || /unique/i.test(String((e as { cause?: unknown }).cause))) redirect(`${base(tax)}?error=exists`);
    throw e;
  }
  revalidatePath("/", "layout");
  redirect(`${base(tax)}?message=${id ? "updated" : "added"}`);
}

export async function deleteTerms(tax: Tax, formData: FormData) {
  await requireCap("manage_categories");
  const action = String(formData.get("action") ?? "");
  const single = Number(formData.get("delete_id"));
  const ids = single ? [single] : action === "delete" ? formData.getAll("ids[]").map(Number).filter(Boolean) : [];
  if (ids.length) {
    const t = table(tax);
    await db.delete(t).where(inArray(t.id, ids));
  }
  revalidatePath("/", "layout");
  redirect(`${base(tax)}?message=deleted&n=${ids.length}`);
}
