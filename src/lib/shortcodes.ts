/**
 * WordPress-style blocks written as shortcodes in the Markdown body.
 * Shared by the public renderer (lib/markdown.ts, which sanitizes the result)
 * and the SEO analyzer, so both see the same HTML.
 *
 *   [gallery columns="3"]            [columns]              [button url="https://…" text="Shop now" style="primary" align="center"]
 *   ![Alt](/media/1/a.jpg)           Left column Markdown   [embed url="https://www.youtube.com/watch?v=…"]
 *   ![Alt](/media/2/b.jpg)           [column]
 *   [/gallery]                       Right column Markdown
 *                                    [/columns]
 *
 * Unknown shortcodes such as [product id="12"] are left in place for other renderers.
 */

export function parseAttrs(s: string) {
  const out: Record<string, string> = {};
  for (const m of s.matchAll(/([a-z_-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+))/gi)) {
    out[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  }
  return out;
}

function esc(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function embedSrc(url: string): string | null {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, "");
    let id: string | null = null;
    if (host === "youtube.com") id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/)?.[1] ?? null;
    if (host === "youtu.be") id = u.pathname.slice(1).split("/")[0] || null;
    if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`;
    if (host === "vimeo.com") {
      const v = u.pathname.match(/^\/(\d{5,})/)?.[1];
      if (v) return `https://player.vimeo.com/video/${v}`;
    }
  } catch {}
  return null;
}

function embedHtml(url: string, title = "Embedded video") {
  const src = embedSrc(url);
  if (!src) return null;
  return `<div class="wp-embed"><iframe src="${esc(src)}" title="${esc(title)}" loading="lazy" allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
}

function buttonHtml(a: Record<string, string>) {
  const url = a.url ?? a.href ?? "";
  if (!/^(https?:\/\/|\/)/.test(url)) return null;
  const style = a.style === "outline" ? "outline" : "primary";
  const align = ["left", "center", "right"].includes(a.align) ? a.align : "left";
  return `<p class="wp-button-wrap align-${align}"><a class="wp-button ${style}" href="${esc(url)}">${esc(a.text || "Learn more")}</a></p>`;
}

/**
 * Expands block shortcodes. `md` is a function that renders a Markdown fragment to HTML.
 */
export function expandShortcodes(body: string, md: (fragment: string) => string): string {
  const out: string[] = [];
  let buffer: string[] = [];
  const flush = () => {
    if (buffer.length) out.push(md(buffer.join("\n")));
    buffer = [];
  };
  const lines = (body ?? "").replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    let m: RegExpMatchArray | null;

    if ((m = line.match(/^\[(gallery|columns)\b([^\]]*)\]$/i))) {
      const tag = m[1].toLowerCase();
      const attrs = parseAttrs(m[2]);
      const end = lines.findIndex((l, j) => j > i && l.trim().toLowerCase() === `[/${tag}]`);
      if (end > i) {
        flush();
        const inner = lines.slice(i + 1, end).join("\n");
        if (tag === "gallery") {
          const cols = Math.min(4, Math.max(2, Number(attrs.columns) || 3));
          out.push(`<div class="wp-gallery cols-${cols}">${md(inner)}</div>`);
        } else {
          const parts = inner.split(/^\s*\[column\]\s*$/im);
          out.push(`<div class="wp-columns cols-${Math.min(4, parts.length)}">${parts.map((p) => `<div class="wp-column">${md(p)}</div>`).join("")}</div>`);
        }
        i = end;
        continue;
      }
    }
    if ((m = line.match(/^\[button\b([^\]]*)\]$/i))) {
      const html = buttonHtml(parseAttrs(m[1]));
      if (html) {
        flush();
        out.push(html);
        continue;
      }
    }
    if ((m = line.match(/^\[embed\b([^\]]*)\]$/i)) || (m = line.match(/^(https?:\/\/(?:www\.)?(?:youtube\.com|youtu\.be|vimeo\.com)\/\S+)$/i))) {
      const url = m[1].startsWith("http") ? m[1] : parseAttrs(m[1]).url ?? "";
      const html = embedHtml(url);
      if (html) {
        flush();
        out.push(html);
        continue;
      }
    }
    buffer.push(lines[i]);
  }
  flush();
  return out.join("\n");
}
