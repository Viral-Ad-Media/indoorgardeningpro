/**
 * The canonical production address. Vercel serves the site on www.indoorgardeningpro.com and
 * 308-redirects the bare domain to it, so every sitemap, canonical and Open Graph URL must use www.
 */
export const PRODUCTION_URL = "https://www.indoorgardeningpro.com";

/**
 * NEXT_PUBLIC_SITE_URL can override the address (e.g. for a staging domain), but a *.vercel.app
 * host or the bare domain that redirects is never used: either would point search engines at URLs
 * that redirect or that duplicate the real site.
 */
function canonicalSiteUrl(raw: string | undefined) {
  const value = raw?.trim();
  if (!value) return PRODUCTION_URL;
  try {
    const u = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    if (u.hostname.endsWith(".vercel.app")) return PRODUCTION_URL;
    if (u.hostname === "indoorgardeningpro.com") return PRODUCTION_URL;
    return `${u.protocol}//${u.host}`;
  } catch {
    return PRODUCTION_URL;
  }
}

export const site = {
  name: "Indoor Gardening Pro",
  tagline: "Practical guides for growing healthy plants indoors",
  description:
    "Plain-English guides to houseplants, indoor herbs and vegetables, grow lights, hydroponics and plant care, from Indoor Gardening Pro.",
  url: canonicalSiteUrl(process.env.NEXT_PUBLIC_SITE_URL),
  nav: [
    { href: "/plant-guide/", label: "Plant Guide" },
    { href: "/plant-care/", label: "Plant Care" },
    { href: "/green-house/", label: "Greenhouse & Hydroponics" },
    { href: "/blog/", label: "All Articles" },
    { href: "/about/", label: "About" },
  ],
  footer: [
    { href: "/about/", label: "About" },
    { href: "/contact/", label: "Contact" },
    { href: "/privacy-policy/", label: "Privacy Policy" },
    { href: "/affiliate-disclosure/", label: "Affiliate Disclosure" },
  ],
};
