import type { Metadata } from "next";
import Link from "next/link";
import { requireCap } from "@/lib/session";
import { site } from "@/lib/site";

export const metadata: Metadata = { title: "Permalink Settings" };

export default async function Permalinks() {
  await requireCap("manage_options");
  const rows: [string, string, boolean][] = [
    ["Plain", `${site.url}/?p=123`, false],
    ["Day and name", `${site.url}/2026/11/30/sample-post/`, false],
    ["Month and name", `${site.url}/2026/11/sample-post/`, false],
    ["Post name", `${site.url}/sample-post/`, true],
  ];
  return (
    <div className="wrap">
      <h1>Permalink Settings</h1>
      <p>
        This site uses the <strong>Post name</strong> structure, which matches the old WordPress URLs. Old dated links such as{" "}
        <code>/2022/04/16/sample-post/</code> are redirected automatically. To move a single URL, add a redirect in{" "}
        <Link href="/admin/redirects/">Rank Math SEO › Redirections</Link>.
      </p>
      <h2 className="title">Common Settings</h2>
      <table className="form-table" role="presentation">
        <tbody>
          {rows.map(([label, example, on]) => (
            <tr key={label}>
              <th scope="row">
                <label>
                  <input type="radio" checked={on} readOnly disabled={!on} /> {label}
                </label>
              </th>
              <td><code>{example}</code></td>
            </tr>
          ))}
          <tr>
            <th scope="row">Category base</th>
            <td><code>{site.url}/plant-care/</code> <span className="description">(categories live at the site root)</span></td>
          </tr>
          <tr>
            <th scope="row">Tag base</th>
            <td><code>{site.url}/tag/sample-tag/</code></td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
