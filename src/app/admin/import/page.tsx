import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { Notice } from "../_components/ui";
import { runImport } from "./actions";

export const metadata: Metadata = { title: "Import" };

const ERRORS: Record<string, string> = {
  nofile: "Choose a file to import.",
  size: "The file is larger than 3.5 MB. Split the export into smaller files.",
  format: "That file is not a WordPress export (WXR) or a JSON export from this site.",
  parse: "The file could not be read. Check that it is a complete export file.",
};

export default async function Import({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; skipped?: string; notes?: string; error?: string }>;
}) {
  await requireCap("manage_options");
  const sp = await searchParams;
  return (
    <div className="wrap">
      <h1>Import</h1>
      {sp.error && <Notice type="error">{ERRORS[sp.error] ?? "The import failed."}</Notice>}
      {sp.created !== undefined && (
        <Notice>
          All done. {sp.created} created, {sp.updated} updated, {sp.skipped} skipped. {sp.notes}
        </Notice>
      )}
      <p>Import posts, pages, categories, tags and Rank Math SEO fields from another site.</p>
      <table className="wp-list-table widefat fixed striped" style={{ maxWidth: 760 }}>
        <thead>
          <tr><th scope="col" style={{ width: 220 }}>Format</th><th scope="col">Description</th></tr>
        </thead>
        <tbody>
          <tr>
            <td><strong>WordPress</strong></td>
            <td>The .xml file from Tools &gt; Export in any WordPress site. Rank Math titles, descriptions, focus keywords, canonical URLs and robots settings come across too.</td>
          </tr>
          <tr>
            <td><strong>This site (JSON)</strong></td>
            <td>The .json file from Tools &gt; Export here, including affiliate products, redirections and settings.</td>
          </tr>
        </tbody>
      </table>
      <form action={runImport} style={{ marginTop: 20 }}>
        <p>
          <label htmlFor="import-file">Choose a file from your computer:</label> (Maximum size: 3.5 MB)
          <br />
          <input type="file" id="import-file" name="import" accept=".xml,.json,application/json,text/xml" required />
        </p>
        <p>
          <label><input type="checkbox" name="overwrite" /> Overwrite items that already exist (matched by slug)</label>
        </p>
        <p className="submit"><button className="button button-primary">Upload file and import</button></p>
      </form>
    </div>
  );
}
