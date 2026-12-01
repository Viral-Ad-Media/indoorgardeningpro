import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { site } from "@/lib/site";
import { Notice } from "../_components/ui";
import { saveGeneral } from "./actions";

export const metadata: Metadata = { title: "General Settings" };

export default async function General({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireCap("manage_options");
  const s = await getSettings();
  return (
    <div className="wrap">
      <h1>General Settings</h1>
      {(await searchParams).updated && <Notice>Settings saved.</Notice>}
      <form action={saveGeneral}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr>
              <th scope="row"><label htmlFor="siteTitle">Site Title</label></th>
              <td><input name="siteTitle" id="siteTitle" type="text" defaultValue={s.siteTitle} className="regular-text" /></td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="tagline">Tagline</label></th>
              <td>
                <input name="tagline" id="tagline" type="text" defaultValue={s.tagline} className="regular-text" />
                <p className="description">In a few words, explain what this site is about.</p>
              </td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="siteDescription">Home page meta description</label></th>
              <td><textarea name="siteDescription" id="siteDescription" rows={3} defaultValue={s.siteDescription} className="large-text" /></td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="siteurl">Site Address (URL)</label></th>
              <td>
                <input id="siteurl" type="url" value={site.url} className="regular-text" readOnly disabled />
                <p className="description">Set with the NEXT_PUBLIC_SITE_URL environment variable in Vercel.</p>
              </td>
            </tr>
            <tr>
              <th scope="row"><label htmlFor="adminEmail">Administration Email Address</label></th>
              <td>
                <input name="adminEmail" id="adminEmail" type="email" defaultValue={s.adminEmail} className="regular-text" />
                <p className="description">This address is used for admin purposes.</p>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="submit"><button className="button button-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
