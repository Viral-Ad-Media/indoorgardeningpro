"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { uploadToLibrary } from "@/lib/upload-client";
import { listMediaLibrary, updateMedia, type MediaItem } from "../media/actions";

function formatBytes(n: number) {
  if (n > 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.round(n / 1024)} KB`;
}

/** Uploader with drag and drop, used on Media > Add New and inside the media modal. */
export function Uploader({ onUploaded }: { onUploaded: (item: MediaItem) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const [queue, setQueue] = useState<{ name: string; progress: number; error?: string }[]>([]);

  async function handle(files: FileList | File[]) {
    for (const file of Array.from(files)) {
      const idx = queue.length;
      setQueue((q) => [...q, { name: file.name, progress: 0 }]);
      try {
        const item = await uploadToLibrary(file, {
          onProgress: (p) => setQueue((q) => q.map((x, i) => (i === idx || x.name === file.name ? { ...x, progress: p } : x))),
        });
        setQueue((q) => q.map((x) => (x.name === file.name ? { ...x, progress: 1 } : x)));
        onUploaded(item);
      } catch (e) {
        setQueue((q) => q.map((x) => (x.name === file.name ? { ...x, error: (e as Error).message } : x)));
      }
    }
  }

  return (
    <div>
      <div
        className={`uploader-inline${drag ? " drag-over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          handle(e.dataTransfer.files);
        }}
      >
        <h2>Drop files to upload</h2>
        <p>or</p>
        <button type="button" className="button button-hero" onClick={() => input.current?.click()}>
          Select Files
        </button>
        <input ref={input} type="file" multiple hidden accept="image/*,video/mp4,video/webm,audio/mpeg,application/pdf" onChange={(e) => e.target.files && handle(e.target.files)} />
        <p className="description" style={{ marginTop: 16 }}>Maximum upload file size: 32 MB.</p>
      </div>
      {queue.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: "0 0 16px" }}>
          {queue.map((q, i) => (
            <li key={i} style={{ background: "#fff", border: "1px solid #dcdcde", padding: "8px 12px", marginBottom: 4 }}>
              <strong>{q.name}</strong>{" "}
              {q.error ? (
                <span style={{ color: "#d63638" }}>{q.error}</span>
              ) : q.progress >= 1 ? (
                <span style={{ color: "#00a32a" }}>Uploaded</span>
              ) : (
                <span>{Math.round(q.progress * 100)}%</span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MediaModal({
  title = "Add Media",
  button = "Insert into post",
  multiple = false,
  imagesOnly = false,
  onSelect,
  onClose,
}: {
  title?: string;
  button?: string;
  multiple?: boolean;
  imagesOnly?: boolean;
  onSelect: (items: MediaItem[]) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"library" | "upload">("library");
  const [items, setItems] = useState<MediaItem[]>([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const active = selected[selected.length - 1];

  const load = useCallback(async () => {
    setLoading(true);
    const r = await listMediaLibrary({ search, type: imagesOnly ? "image" : undefined });
    setItems(r.items);
    setLoading(false);
  }, [search, imagesOnly]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  function toggle(item: MediaItem) {
    setSelected((s) =>
      s.some((x) => x.id === item.id) ? s.filter((x) => x.id !== item.id) : multiple ? [...s, item] : [item],
    );
  }

  function patchActive(fields: Partial<MediaItem>) {
    if (!active) return;
    const next = { ...active, ...fields };
    setSelected((s) => s.map((x) => (x.id === active.id ? next : x)));
    setItems((list) => list.map((x) => (x.id === active.id ? next : x)));
  }

  return (
    <>
      <div className="media-modal-backdrop" onClick={onClose} />
      <div className="media-modal wp-core-ui" role="dialog" aria-modal="true" aria-label={title}>
        <div className="media-modal-header">
          <h1>{title}</h1>
          <button type="button" className="media-modal-close" onClick={onClose} aria-label="Close dialog">
            ×
          </button>
        </div>
        <div className="media-router">
          <button type="button" className={tab === "upload" ? "active" : ""} onClick={() => setTab("upload")}>
            Upload files
          </button>
          <button type="button" className={tab === "library" ? "active" : ""} onClick={() => setTab("library")}>
            Media Library
          </button>
        </div>
        <div className="media-modal-body">
          <div className="media-modal-content">
            {tab === "upload" ? (
              <Uploader
                onUploaded={(item) => {
                  setItems((list) => [item, ...list]);
                  setSelected((s) => (multiple ? [...s, item] : [item]));
                  setTab("library");
                }}
              />
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
                  <input type="search" placeholder="Search media" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search media" />
                </div>
                {loading && items.length === 0 ? (
                  <p>Loading…</p>
                ) : items.length === 0 ? (
                  <p>No media items found.</p>
                ) : (
                  <ul className="attachments">
                    {items.map((m) => {
                      const sel = selected.some((x) => x.id === m.id);
                      return (
                        <li key={m.id} className={`attachment${sel ? " selected" : ""}`}>
                          <button type="button" onClick={() => toggle(m)} aria-pressed={sel} aria-label={m.title || m.filename}>
                            {m.mimeType.startsWith("image/") ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={m.url} alt="" loading="lazy" />
                            ) : (
                              <span style={{ display: "flex", height: "100%", alignItems: "center", justifyContent: "center", padding: 8, fontSize: 12 }}>{m.filename}</span>
                            )}
                          </button>
                          {sel && <span className="check">✓</span>}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </>
            )}
          </div>
          <aside className="media-sidebar">
            {active ? (
              <>
                <h2>Attachment details</h2>
                {active.mimeType.startsWith("image/") && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={active.url} alt="" />
                )}
                <p style={{ fontSize: 12, color: "#646970", wordBreak: "break-all" }}>
                  <strong>{active.filename}</strong>
                  <br />
                  {new Date(active.createdAt).toLocaleDateString()}
                  <br />
                  {formatBytes(active.size)}
                  {active.width ? ` · ${active.width} by ${active.height} pixels` : ""}
                </p>
                <label htmlFor="mm-alt">Alternative Text</label>
                <textarea id="mm-alt" rows={2} value={active.alt} onChange={(e) => patchActive({ alt: e.target.value })} onBlur={() => updateMedia(active.id, active)} />
                <p className="description">Describe the purpose of the image. Include the focus keyword where it fits.</p>
                <label htmlFor="mm-title">Title</label>
                <input id="mm-title" type="text" value={active.title} onChange={(e) => patchActive({ title: e.target.value })} onBlur={() => updateMedia(active.id, active)} />
                <label htmlFor="mm-caption">Caption</label>
                <textarea id="mm-caption" rows={2} value={active.caption} onChange={(e) => patchActive({ caption: e.target.value })} onBlur={() => updateMedia(active.id, active)} />
                <label>File URL</label>
                <input type="text" readOnly value={active.url} onFocus={(e) => e.currentTarget.select()} />
              </>
            ) : (
              <p style={{ marginTop: 24, color: "#646970" }}>Select an item to see its details.</p>
            )}
          </aside>
        </div>
        <div className="media-frame-toolbar">
          {multiple && selected.length > 0 && <span style={{ marginRight: "auto", alignSelf: "center" }}>{selected.length} selected</span>}
          <button
            type="button"
            className="button button-primary button-large"
            disabled={!selected.length}
            onClick={async () => {
              if (active) await updateMedia(active.id, active);
              onSelect(selected);
            }}
          >
            {button}
          </button>
        </div>
      </div>
    </>
  );
}
