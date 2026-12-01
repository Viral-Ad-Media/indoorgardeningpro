"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { uploadToLibrary } from "@/lib/upload-client";
import { deleteMedia, updateMedia } from "../actions";

type Item = {
  id: number;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  width: number | null;
  height: number | null;
  title: string;
  alt: string;
  caption: string;
  createdAt: string;
  author: string | null;
};

type Crop = { x: number; y: number; w: number; h: number } | null;

const EDITABLE = ["image/jpeg", "image/png", "image/webp"];

export function AttachmentEditor({ item }: { item: Item }) {
  const router = useRouter();
  const [fields, setFields] = useState({ title: item.title, alt: item.alt, caption: item.caption });
  const [saved, setSaved] = useState(false);
  const [editing, setEditing] = useState(false);

  return (
    <div className="attachment-details">
      <div className="thumbnail">
        {editing ? (
          <ImageEditor
            item={item}
            onCancel={() => setEditing(false)}
            onSaved={() => {
              setEditing(false);
              router.refresh();
            }}
          />
        ) : item.mimeType.startsWith("image/") ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.url} alt={fields.alt} />
            {EDITABLE.includes(item.mimeType) && (
              <p>
                <button type="button" className="button" onClick={() => setEditing(true)}>
                  Edit Image
                </button>
              </p>
            )}
          </>
        ) : item.mimeType.startsWith("video/") ? (
          <video src={item.url} controls style={{ maxWidth: "100%" }} />
        ) : (
          <p>
            <a href={item.url} target="_blank" rel="noreferrer">{item.filename}</a>
          </p>
        )}
      </div>
      <div className="attachment-info postbox" style={{ padding: 16 }}>
        <div className="details">
          <strong>Uploaded on:</strong> {new Date(item.createdAt).toLocaleString()}
          <br />
          {item.author && (
            <>
              <strong>Uploaded by:</strong> {item.author}
              <br />
            </>
          )}
          <strong>File name:</strong> {item.filename}
          <br />
          <strong>File type:</strong> {item.mimeType}
          <br />
          <strong>File size:</strong> {item.size > 1048576 ? `${(item.size / 1048576).toFixed(1)} MB` : `${Math.round(item.size / 1024)} KB`}
          {item.width && (
            <>
              <br />
              <strong>Dimensions:</strong> {item.width} by {item.height} pixels
            </>
          )}
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await updateMedia(item.id, fields);
            setSaved(true);
            router.refresh();
          }}
        >
          <label htmlFor="att-alt">Alternative Text</label>
          <textarea id="att-alt" rows={2} value={fields.alt} onChange={(e) => setFields({ ...fields, alt: e.target.value })} />
          <p className="description">Describe the purpose of the image. Leave empty if the image is purely decorative.</p>
          <label htmlFor="att-title">Title</label>
          <input id="att-title" type="text" value={fields.title} onChange={(e) => setFields({ ...fields, title: e.target.value })} />
          <label htmlFor="att-caption">Caption</label>
          <textarea id="att-caption" rows={2} value={fields.caption} onChange={(e) => setFields({ ...fields, caption: e.target.value })} />
          <label htmlFor="att-url">File URL</label>
          <input id="att-url" type="text" readOnly value={item.url} onFocus={(e) => e.currentTarget.select()} />
          <p style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 16 }}>
            <button className="button button-primary">Update</button>
            {saved && <span style={{ color: "#00a32a" }}>Saved.</span>}
          </p>
        </form>
        <form
          action={deleteMedia.bind(null, item.id)}
          onSubmit={(e) => {
            if (!window.confirm("You are about to permanently delete this item from your site. This action cannot be undone.")) e.preventDefault();
          }}
        >
          <button className="button-link button-link-delete">Delete permanently</button>
        </form>
      </div>
    </div>
  );
}

/** Crop, rotate, flip and scale, like WordPress's image editor. Saves a new copy of the file. */
function ImageEditor({ item, onCancel, onSaved }: { item: Item; onCancel: () => void; onSaved: () => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [rotate, setRotate] = useState(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState(false);
  const [flipV, setFlipV] = useState(false);
  const [crop, setCrop] = useState<Crop>(null);
  const [scale, setScale] = useState(100);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = item.url;
  }, [item.url]);

  // Draw the rotated/flipped image (before crop) on the preview canvas.
  useEffect(() => {
    if (!img || !canvas.current) return;
    const c = canvas.current;
    const swap = rotate % 180 !== 0;
    c.width = swap ? img.naturalHeight : img.naturalWidth;
    c.height = swap ? img.naturalWidth : img.naturalHeight;
    const ctx = c.getContext("2d")!;
    ctx.save();
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate((rotate * Math.PI) / 180);
    ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    ctx.restore();
  }, [img, rotate, flipH, flipV]);

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    const c = e.currentTarget;
    return {
      x: Math.max(0, Math.min(c.width, ((e.clientX - r.left) / r.width) * c.width)),
      y: Math.max(0, Math.min(c.height, ((e.clientY - r.top) / r.height) * c.height)),
    };
  }

  async function save() {
    if (!canvas.current) return;
    setBusy(true);
    setError("");
    try {
      const src = canvas.current;
      const area = crop && crop.w > 4 && crop.h > 4 ? crop : { x: 0, y: 0, w: src.width, h: src.height };
      const out = document.createElement("canvas");
      out.width = Math.max(1, Math.round((area.w * scale) / 100));
      out.height = Math.max(1, Math.round((area.h * scale) / 100));
      out.getContext("2d")!.drawImage(src, area.x, area.y, area.w, area.h, 0, 0, out.width, out.height);
      const type = EDITABLE.includes(item.mimeType) ? item.mimeType : "image/png";
      const blob = await new Promise<Blob | null>((res) => out.toBlob(res, type, 0.9));
      if (!blob) throw new Error("Could not create the image.");
      await uploadToLibrary(blob, { replaceId: item.id, filename: item.filename });
      onSaved();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const c = canvas.current;
  return (
    <div style={{ textAlign: "left" }}>
      <div className="quicktags-toolbar" style={{ marginBottom: 8 }}>
        <button type="button" className="ed_button" onClick={() => { setRotate((r) => (r + 270) % 360); setCrop(null); }}>⟲ Rotate left</button>
        <button type="button" className="ed_button" onClick={() => { setRotate((r) => (r + 90) % 360); setCrop(null); }}>⟳ Rotate right</button>
        <button type="button" className="ed_button" onClick={() => setFlipH((f) => !f)}>⇋ Flip horizontal</button>
        <button type="button" className="ed_button" onClick={() => setFlipV((f) => !f)}>⇵ Flip vertical</button>
        <button type="button" className="ed_button" onClick={() => setCrop(null)} disabled={!crop}>Clear crop</button>
      </div>
      <p className="description">Drag on the image to select an area to crop.</p>
      <div style={{ position: "relative", display: "inline-block", maxWidth: "100%" }}>
        <canvas
          ref={canvas}
          style={{ maxWidth: "100%", maxHeight: "60vh", display: "block", cursor: "crosshair", touchAction: "none" }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = point(e);
            setCrop(null);
          }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const p = point(e);
            const s = drag.current;
            setCrop({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
          }}
          onPointerUp={() => (drag.current = null)}
        />
        {crop && c && (
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: `${(crop.x / c.width) * 100}%`,
              top: `${(crop.y / c.height) * 100}%`,
              width: `${(crop.w / c.width) * 100}%`,
              height: `${(crop.h / c.height) * 100}%`,
              border: "1px dashed #fff",
              boxShadow: "0 0 0 9999px rgba(0,0,0,.5)",
              pointerEvents: "none",
            }}
          />
        )}
      </div>
      <p style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
        <label>
          Scale{" "}
          <input type="number" className="small-text" min={5} max={100} value={scale} onChange={(e) => setScale(Math.min(100, Math.max(5, Number(e.target.value) || 100)))} />%
        </label>
        {c && (
          <span className="description">
            Result: {Math.round(((crop?.w || c.width) * scale) / 100)} × {Math.round(((crop?.h || c.height) * scale) / 100)} px
            {crop ? ` (crop ${Math.round(crop.w)} × ${Math.round(crop.h)})` : ""}
          </span>
        )}
      </p>
      {error && <div className="notice notice-error"><p>{error}</p></div>}
      <p style={{ display: "flex", gap: 8 }}>
        <button type="button" className="button button-primary" onClick={save} disabled={busy || !img}>
          {busy ? "Saving…" : "Save"}
        </button>
        <button type="button" className="button" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
      </p>
      <p className="description">Saving replaces this file with the edited version under a new file name. Posts that already use the old URL keep working.</p>
    </div>
  );
}
