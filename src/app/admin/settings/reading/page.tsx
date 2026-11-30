import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { Notice } from "../../_components/ui";
import { saveReading } from "../actions";

export const metadata: Metadata = { title: "Reading Settings" };

export default async function Reading({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  await requireCap("manage_options");
  const s = await getSettings();
  return (
    <div className="wrap">
      <h1>Reading Settings</h1>
      {(await searchParams).updated && <Notice>Settings saved.</Notice>}
      <form action={saveReading}>
        <table className="form-table" role="presentation">
          <tbody>
            <tr>
              <th scope="row"><label htmlFor="postsPerPage">Blog pages show at most</label></th>
              <td><input name="postsPerPage" id="postsPerPage" type="number" min={1} max={50} defaultValue={s.postsPerPage} className="small-text" /> posts</td>
            </tr>
            <tr>
              <th scope="row">Search engine visibility</th>
              <td>
                <label>
                  <input name="discourageSearch" type="checkbox" defaultChecked={s.discourageSearch} /> Discourage search engines from indexing this site
                </label>
                <p className="description">It is up to search engines to honor this request.</p>
              </td>
            </tr>
          </tbody>
        </table>
        <p className="submit"><button className="button button-primary">Save Changes</button></p>
      </form>
    </div>
  );
}
