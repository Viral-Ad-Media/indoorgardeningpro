"use client";
import Link from "next/link";
import { useState } from "react";
import type { MediaItem } from "../actions";
import { Uploader } from "../../_components/media-modal";

export function NewMediaUploader() {
  const [done, setDone] = useState<MediaItem[]>([]);
  return (
    <>
      <Uploader onUploaded={(item) => setDone((d) => [item, ...d])} />
      {done.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {done.map((m) => (
            <li key={m.id} style={{ display: "flex", alignItems: "center", gap: 12, background: "#fff", border: "1px solid #dcdcde", padding: 8, marginBottom: 4 }}>
              {m.mimeType.startsWith("image/") && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.url} alt="" style={{ width: 48, height: 48, objectFit: "cover" }} />
              )}
              <span style={{ flex: 1 }}>{m.filename}</span>
              <Link href={`/admin/media/${m.id}/`}>Edit</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
