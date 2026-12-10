import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";
import { site } from "@/lib/site";

// Saving settings in the admin refreshes this straight away; the daily timer is a backstop.
export const revalidate = 86400;

export default async function robots(): Promise<MetadataRoute.Robots> {
  // Settings > Reading > "Discourage search engines from indexing this site".
  const { discourageSearch } = await getSettings();
  return {
    rules: [{ userAgent: "*", ...(discourageSearch ? { disallow: "/" } : { allow: "/", disallow: ["/admin/", "/api/", "/sign-in/"] }) }],
    sitemap: `${site.url}/sitemap.xml`,
  };
}
