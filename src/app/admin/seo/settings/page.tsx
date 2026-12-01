import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { Notice } from "../../_components/ui";
import { saveSeoSettings } from "../../settings/actions";

export const metadata: Metadata = { title: "Rank Math General Settings" };

export default async function SeoSettings({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireCap("manage_options");
  const s = await getSettings();
  return (
    <div className="wrap">
      <h1>General Settings</h1>
      {(await searchParams).updated && <Notice>Settings saved.</Notice>}
      <form action={saveSeoSettings}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr>
              <th scope="row"><label htmlFor="seoMinScore">Minimum SEO score to publish</label></th>
              <td>
                <input id="seoMinScore" name="seoMinScore" type="number" min={0} max={100} defaultValue={s.seoMinScore} className="small-text" /> / 100
                <p className="description">Rank Math calls 80+ a good score. Pages are never blocked.</p>
              </td>
            </tr>
            <tr>
              <th scope="row">When a post scores below the minimum</th>
              <td>
                <fieldset>
                  <label><input type="radio" name="seoEnforcement" value="block" defaultChecked={s.seoEnforcement === "block"} /> Block publishing (the post is saved as a draft)</label><br />
                  <label><input type="radio" name="seoEnforcement" value="warn" defaultChecked={s.seoEnforcement === "warn"} /> Publish, but show a warning</label><br />
                  <label><input type="radio" name="seoEnforcement" value="off" defaultChecked={s.seoEnforcement === "off"} /> Do nothing</label>
                </fieldset>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="submit"><button className="button button-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
