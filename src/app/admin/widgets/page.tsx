import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { getAppearance } from "@/lib/settings";
import { Notice } from "../_components/ui";
import { saveWidgets } from "../settings/actions";

export const metadata: Metadata = { title: "Widgets" };

export default async function Widgets({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireCap("manage_options");
  const { widgets: w } = await getAppearance();
  return (
    <div className="wrap">
      <h1>Widgets</h1>
      {(await searchParams).updated && <Notice>Widgets updated.</Notice>}
      <form action={saveWidgets}>
        <div className="menu-locations">
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Header: Announcement Bar</h2></div>
            <div className="inside">
              <p><label><input type="checkbox" name="announcement_enabled" defaultChecked={w.announcement.enabled} /> Show the announcement bar above the header</label></p>
              <p><label htmlFor="ann-text">Text</label><br /><input id="ann-text" name="announcement_text" className="large-text" defaultValue={w.announcement.text} /></p>
              <p><label htmlFor="ann-href">Link (optional)</label><br /><input id="ann-href" name="announcement_href" className="large-text" defaultValue={w.announcement.href} placeholder="/blog/" /></p>
            </div>
          </div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Footer: About</h2></div>
            <div className="inside">
              <p><label htmlFor="fa-title">Title</label><br /><input id="fa-title" name="footerAbout_title" className="large-text" defaultValue={w.footerAbout.title} /></p>
              <p><label htmlFor="fa-text">Text</label><br /><textarea id="fa-text" name="footerAbout_text" rows={4} className="large-text" defaultValue={w.footerAbout.text} /></p>
            </div>
          </div>
          <div className="postbox">
            <div className="postbox-header"><h2 className="hndle">Footer: Menu Titles &amp; Copyright</h2></div>
            <div className="inside">
              <p><label htmlFor="ft-topics">Topics column title</label><br /><input id="ft-topics" name="footerTopicsTitle" className="large-text" defaultValue={w.footerTopicsTitle} /></p>
              <p><label htmlFor="ft-site">Site column title</label><br /><input id="ft-site" name="footerSiteTitle" className="large-text" defaultValue={w.footerSiteTitle} /></p>
              <p><label htmlFor="ft-copy">Copyright line</label><br /><input id="ft-copy" name="copyright" className="large-text" defaultValue={w.copyright} /></p>
              <p className="description">Use <code>{"{year}"}</code> for the current year.</p>
            </div>
          </div>
        </div>
        <p className="submit"><button className="button button-primary">Save Widgets</button></p>
      </form>
    </div>
  );
}
