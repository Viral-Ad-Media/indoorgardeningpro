import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { getAppearance } from "@/lib/settings";
import { Notice } from "../_components/ui";
import { saveMenus } from "../settings/actions";
import { MenuEditor } from "./menu-editor";

export const metadata: Metadata = { title: "Menus" };

export default async function Menus({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireCap("manage_options");
  const a = await getAppearance();
  return (
    <div className="wrap">
      <h1>Menus</h1>
      {(await searchParams).updated && <Notice>Menus updated.</Notice>}
      <p className="description">
        Edit the links in each menu location. Drag order is set with the arrows. Links must start with <code>/</code> or <code>https://</code>.
      </p>
      <form action={saveMenus}>
        <MenuEditor
          locations={[
            { key: "primary", title: "Primary Menu", hint: "Shown in the site header.", links: a.menus.primary },
            { key: "footerTopics", title: "Footer: Topics", hint: "First link column in the footer.", links: a.menus.footerTopics },
            { key: "footerSite", title: "Footer: Site", hint: "Second link column in the footer.", links: a.menus.footerSite },
          ]}
        />
        <p className="submit">
          <button className="button button-primary">Save Menus</button>
        </p>
      </form>
    </div>
  );
}
