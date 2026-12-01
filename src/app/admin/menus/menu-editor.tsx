"use client";
import { useState } from "react";
import type { MenuLink } from "@/lib/settings";

type Location = { key: string; title: string; hint: string; links: MenuLink[] };

function MenuBox({ loc }: { loc: Location }) {
  const [links, setLinks] = useState<MenuLink[]>(loc.links);
  const move = (i: number, d: number) =>
    setLinks((l) => {
      const n = [...l];
      const j = i + d;
      if (j < 0 || j >= n.length) return l;
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });
  const set = (i: number, k: keyof MenuLink, v: string) => setLinks((l) => l.map((x, idx) => (idx === i ? { ...x, [k]: v } : x)));

  return (
    <div className="postbox">
      <div className="postbox-header">
        <h2 className="hndle">{loc.title}</h2>
      </div>
      <div className="inside">
        <p className="description">{loc.hint}</p>
        {links.length === 0 && <p>No items yet.</p>}
        <ul className="menu-items">
          {links.map((l, i) => (
            <li key={i} className="menu-item-bar">
              <input aria-label="Navigation label" name={`${loc.key}_label`} value={l.label} placeholder="Navigation label" onChange={(e) => set(i, "label", e.target.value)} />
              <input aria-label="URL" name={`${loc.key}_href`} value={l.href} placeholder="/blog/" onChange={(e) => set(i, "href", e.target.value)} />
              <span className="menu-item-actions">
                <button type="button" className="button" aria-label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>↑</button>
                <button type="button" className="button" aria-label="Move down" onClick={() => move(i, 1)} disabled={i === links.length - 1}>↓</button>
                <button type="button" className="button-link button-link-delete" onClick={() => setLinks((x) => x.filter((_, idx) => idx !== i))}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
        <button type="button" className="button" onClick={() => setLinks((l) => [...l, { label: "", href: "" }])}>
          Add menu item
        </button>
      </div>
    </div>
  );
}

export function MenuEditor({ locations }: { locations: Location[] }) {
  return (
    <div className="menu-locations">
      {locations.map((l) => (
        <MenuBox key={l.key} loc={l} />
      ))}
    </div>
  );
}
