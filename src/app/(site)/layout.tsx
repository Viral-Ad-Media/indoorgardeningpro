import type { Metadata } from "next";
import { SiteChrome } from "@/components/site-chrome";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { default: `${s.siteTitle}: ${s.tagline}`, template: `%s | ${s.siteTitle}` },
    description: s.siteDescription,
    openGraph: { siteName: s.siteTitle, type: "website", locale: "en_US" },
    robots: s.discourageSearch ? { index: false, follow: false } : undefined,
  };
}

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SiteChrome>{children}</SiteChrome>;
}
