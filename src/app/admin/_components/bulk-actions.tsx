"use client";
import { useState } from "react";

export function BulkActions({
  trash,
  categories,
  canPublish,
  allowEdit = true,
  suffix = "",
}: {
  trash: boolean;
  categories: { id: number; name: string }[];
  canPublish: boolean;
  allowEdit?: boolean;
  suffix?: string;
}) {
  const [action, setAction] = useState("-1");
  return (
    <>
      <div className="actions bulkactions">
        <label htmlFor={`bulk-action-selector${suffix}`} className="screen-reader-text">Select bulk action</label>
        <select name={`action${suffix}`} id={`bulk-action-selector${suffix}`} value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="-1">Bulk actions</option>
          {trash ? (
            <>
              <option value="untrash">Restore</option>
              <option value="delete">Delete permanently</option>
            </>
          ) : (
            <>
              {allowEdit && <option value="edit">Edit</option>}
              <option value="trash">Move to Trash</option>
            </>
          )}
        </select>
        <button type="submit" className="button action">Apply</button>
      </div>
      {action === "edit" && (
        <fieldset className="postbox" style={{ width: "100%", margin: "4px 0 8px", padding: "12px" }}>
          <legend className="screen-reader-text">Bulk Edit</legend>
          <strong style={{ display: "block", marginBottom: 8, color: "#1d2327" }}>Bulk Edit</strong>
          <p className="description" style={{ marginBottom: 10 }}>Changes apply to every checked item. Leave a field as is to keep its current value.</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 16 }}>
            {categories.length > 0 && (
              <label>
                Category{" "}
                <select name="bulk_category" defaultValue="">
                  <option value="">— No Change —</option>
                  <option value="none">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </label>
            )}
            {categories.length > 0 && (
              <label>
                Add tags <input type="text" name="bulk_tags" placeholder="Separate tags with commas" className="regular-text" />
              </label>
            )}
            <label>
              Status{" "}
              <select name="bulk_status" defaultValue="">
                <option value="">— No Change —</option>
                {canPublish && <option value="published">Published</option>}
                <option value="pending">Pending Review</option>
                <option value="draft">Draft</option>
              </select>
            </label>
          </div>
          {canPublish && (
            <p className="description">Posts below the minimum SEO score stay unpublished when the publish gate is on.</p>
          )}
        </fieldset>
      )}
    </>
  );
}

export function CheckAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select All"
      onChange={(e) => {
        const table = e.currentTarget.closest("table");
        table?.querySelectorAll<HTMLInputElement>('tbody input[type="checkbox"]').forEach((c) => (c.checked = e.currentTarget.checked));
        table?.querySelectorAll<HTMLInputElement>('thead input[type="checkbox"], tfoot input[type="checkbox"]').forEach((c) => (c.checked = e.currentTarget.checked));
      }}
    />
  );
}
