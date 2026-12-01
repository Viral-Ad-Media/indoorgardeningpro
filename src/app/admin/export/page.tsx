import type { Metadata } from "next";
import { requireCap } from "@/lib/session";

export const metadata: Metadata = { title: "Export" };

const KINDS: [string, string][] = [
  ["posts", "Posts (with categories, tags and Rank Math fields)"],
  ["pages", "Pages"],
  ["categories", "Categories"],
  ["tags", "Tags"],
  ["products", "Affiliate products"],
  ["redirects", "Redirections"],
  ["settings", "Settings, menus and widgets"],
];

export default async function Export() {
  await requireCap("manage_options");
  return (
    <div className="wrap">
      <h1>Export</h1>
      <p>When you click the button below, a JSON file is created for you to save. It can be imported here with Tools &gt; Import, on this site or another copy of it.</p>
      <p>Media files are not included in the file. Posts keep their image URLs.</p>
      <h2>Choose what to export</h2>
      <form method="get" action="/admin/export/download/">
        <fieldset>
          <legend className="screen-reader-text">Content to export</legend>
          {KINDS.map(([k, label]) => (
            <p key={k} style={{ margin: "6px 0" }}>
              <label><input type="checkbox" name="kind" value={k} defaultChecked /> {label}</label>
            </p>
          ))}
        </fieldset>
        <p className="submit"><button className="button button-primary">Download Export File</button></p>
      </form>
    </div>
  );
}
