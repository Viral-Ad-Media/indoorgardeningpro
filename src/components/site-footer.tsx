import Link from "next/link";
import { getAppearance } from "@/lib/settings";

export async function SiteFooter() {
  const { menus, widgets } = await getAppearance();
  return (
    <footer className="mt-20 bg-forest text-leaf-100">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:grid-cols-3">
        <div>
          <p className="text-lg font-semibold text-white">{widgets.footerAbout.title}</p>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-leaf-200">{widgets.footerAbout.text}</p>
        </div>
        <nav aria-label={widgets.footerTopicsTitle}>
          <p className="text-sm font-semibold uppercase tracking-wide text-sun">{widgets.footerTopicsTitle}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {menus.footerTopics.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label={widgets.footerSiteTitle}>
          <p className="text-sm font-semibold uppercase tracking-wide text-sun">{widgets.footerSiteTitle}</p>
          <ul className="mt-3 space-y-2 text-sm">
            {menus.footerSite.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className="hover:text-white">{l.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
      <div className="border-t border-white/10 py-5 text-center text-xs text-leaf-200">
        {widgets.copyright.replace("{year}", String(new Date().getFullYear()))}
      </div>
    </footer>
  );
}
