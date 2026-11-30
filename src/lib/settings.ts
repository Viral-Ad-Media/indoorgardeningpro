import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { options } from "@/db/schema";
import { site } from "./site";

export type Settings = {
  siteTitle: string;
  tagline: string;
  siteDescription: string;
  adminEmail: string;
  discourageSearch: boolean;
  postsPerPage: number;
  /** Rank Math style score a post needs before it can be published. */
  seoMinScore: number;
  /** block: refuse to publish below the minimum. warn: publish but flag it. off: no check. */
  seoEnforcement: "block" | "warn" | "off";
};

export const DEFAULT_SETTINGS: Settings = {
  siteTitle: site.name,
  tagline: site.tagline,
  siteDescription: site.description,
  adminEmail: "",
  discourageSearch: false,
  postsPerPage: 9,
  seoMinScore: 80,
  seoEnforcement: "block",
};

function coerce(raw: Record<string, string>): Settings {
  const s = { ...DEFAULT_SETTINGS };
  if (raw.siteTitle) s.siteTitle = raw.siteTitle;
  if (raw.tagline !== undefined) s.tagline = raw.tagline;
  if (raw.siteDescription) s.siteDescription = raw.siteDescription;
  if (raw.adminEmail !== undefined) s.adminEmail = raw.adminEmail;
  if (raw.discourageSearch !== undefined) s.discourageSearch = raw.discourageSearch === "1";
  const ppp = Number(raw.postsPerPage);
  if (Number.isInteger(ppp) && ppp > 0 && ppp <= 50) s.postsPerPage = ppp;
  const min = Number(raw.seoMinScore);
  if (Number.isInteger(min) && min >= 0 && min <= 100) s.seoMinScore = min;
  if (raw.seoEnforcement === "block" || raw.seoEnforcement === "warn" || raw.seoEnforcement === "off") {
    s.seoEnforcement = raw.seoEnforcement;
  }
  return s;
}

/**
 * Site settings from the options table. Falls back to the defaults if the table
 * is missing (database not migrated yet), so the public site never breaks on it.
 */
export const getSettings = cache(async (): Promise<Settings> => {
  try {
    const rows = await db.select().from(options);
    return coerce(Object.fromEntries(rows.map((r) => [r.name, r.value])));
  } catch (err) {
    console.warn(`[settings] using defaults: ${err instanceof Error ? err.message : String(err)}`);
    return DEFAULT_SETTINGS;
  }
});

export async function saveSettings(values: Partial<Record<keyof Settings, string>>) {
  for (const [name, value] of Object.entries(values)) {
    if (value === undefined) continue;
    await db.insert(options).values({ name, value }).onConflictDoUpdate({ target: options.name, set: { value } });
  }
}

/* ---------- Appearance: menus and widgets ---------- */

export type MenuLink = { label: string; href: string };
export type Appearance = {
  menus: { primary: MenuLink[]; footerTopics: MenuLink[]; footerSite: MenuLink[] };
  widgets: {
    announcement: { enabled: boolean; text: string; href: string };
    footerAbout: { title: string; text: string };
    footerTopicsTitle: string;
    footerSiteTitle: string;
    copyright: string;
  };
};

export const DEFAULT_APPEARANCE: Appearance = {
  menus: { primary: site.nav, footerTopics: site.nav.slice(0, 4), footerSite: site.footer },
  widgets: {
    announcement: { enabled: false, text: "", href: "" },
    footerAbout: { title: site.name, text: `${site.tagline}.` },
    footerTopicsTitle: "Topics",
    footerSiteTitle: "Site",
    copyright: `© {year} ${site.name}. All rights reserved.`,
  },
};

export const getAppearance = cache(async (): Promise<Appearance> => {
  try {
    const [row] = await db.select().from(options).where(eq(options.name, "appearance"));
    if (!row) return DEFAULT_APPEARANCE;
    const v = JSON.parse(row.value) as Partial<Appearance>;
    return {
      menus: { ...DEFAULT_APPEARANCE.menus, ...v.menus },
      widgets: {
        ...DEFAULT_APPEARANCE.widgets,
        ...v.widgets,
        announcement: { ...DEFAULT_APPEARANCE.widgets.announcement, ...v.widgets?.announcement },
        footerAbout: { ...DEFAULT_APPEARANCE.widgets.footerAbout, ...v.widgets?.footerAbout },
      },
    };
  } catch (err) {
    console.warn(`[settings] appearance defaults: ${err instanceof Error ? err.message : String(err)}`);
    return DEFAULT_APPEARANCE;
  }
});

export async function saveAppearance(a: Appearance) {
  const value = JSON.stringify(a);
  await db.insert(options).values({ name: "appearance", value }).onConflictDoUpdate({ target: options.name, set: { value } });
}
