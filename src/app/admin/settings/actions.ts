"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireCap } from "@/lib/session";
import { getAppearance, saveAppearance, saveSettings, type MenuLink } from "@/lib/settings";

const str = (fd: FormData, k: string, max = 500) => String(fd.get(k) ?? "").trim().slice(0, max);

export async function saveGeneral(fd: FormData) {
  await requireCap("manage_options");
  await saveSettings({
    siteTitle: str(fd, "siteTitle", 100),
    tagline: str(fd, "tagline", 200),
    siteDescription: str(fd, "siteDescription", 300),
    adminEmail: str(fd, "adminEmail", 200),
  });
  revalidatePath("/", "layout");
  redirect("/admin/settings/?updated=1");
}

export async function saveReading(fd: FormData) {
  await requireCap("manage_options");
  await saveSettings({
    postsPerPage: str(fd, "postsPerPage", 3),
    discourageSearch: fd.get("discourageSearch") === "on" ? "1" : "0",
  });
  revalidatePath("/", "layout");
  revalidatePath("/robots.txt");
  redirect("/admin/settings/reading/?updated=1");
}

export async function saveSeoSettings(fd: FormData) {
  await requireCap("manage_options");
  await saveSettings({ seoMinScore: str(fd, "seoMinScore", 3), seoEnforcement: str(fd, "seoEnforcement", 10) as "block" });
  revalidatePath("/admin/", "layout");
  redirect("/admin/seo/settings/?updated=1");
}

function parseLinks(fd: FormData, prefix: string): MenuLink[] {
  const labels = fd.getAll(`${prefix}_label`).map(String);
  const hrefs = fd.getAll(`${prefix}_href`).map(String);
  return labels
    .map((label, i) => ({ label: label.trim().slice(0, 60), href: (hrefs[i] ?? "").trim().slice(0, 300) }))
    .filter((l) => l.label && (l.href.startsWith("/") || /^https?:\/\//.test(l.href)));
}

export async function saveMenus(fd: FormData) {
  await requireCap("manage_options");
  const a = await getAppearance();
  a.menus = { primary: parseLinks(fd, "primary"), footerTopics: parseLinks(fd, "footerTopics"), footerSite: parseLinks(fd, "footerSite") };
  await saveAppearance(a);
  revalidatePath("/", "layout");
  redirect("/admin/menus/?updated=1");
}

export async function saveWidgets(fd: FormData) {
  await requireCap("manage_options");
  const a = await getAppearance();
  a.widgets = {
    announcement: { enabled: fd.get("announcement_enabled") === "on", text: str(fd, "announcement_text", 200), href: str(fd, "announcement_href", 300) },
    footerAbout: { title: str(fd, "footerAbout_title", 100), text: str(fd, "footerAbout_text", 600) },
    footerTopicsTitle: str(fd, "footerTopicsTitle", 60) || "Topics",
    footerSiteTitle: str(fd, "footerSiteTitle", 60) || "Site",
    copyright: str(fd, "copyright", 200),
  };
  await saveAppearance(a);
  revalidatePath("/", "layout");
  redirect("/admin/widgets/?updated=1");
}
