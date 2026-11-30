"use client";
import { useState } from "react";
import { GROUP_LABELS, scoreBand, type CheckGroup, type SeoResult } from "@/lib/seo/analyze";

function lengthColor(n: number, ok: [number, number]) {
  if (n === 0) return "#dcdcde";
  if (n >= ok[0] && n <= ok[1]) return "var(--rm-good)";
  return n > ok[1] ? "var(--rm-bad)" : "var(--rm-ok)";
}

function Counter({ value, max, ok }: { value: number; max: number; ok: [number, number] }) {
  return (
    <div className="rm-length" aria-hidden="true">
      <span style={{ width: `${Math.min(100, (value / max) * 100)}%`, background: lengthColor(value, ok) }} />
    </div>
  );
}

function highlight(text: string, keyword: string) {
  if (!keyword) return text;
  const i = text.toLowerCase().indexOf(keyword.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + keyword.length)}</mark>
      {text.slice(i + keyword.length)}
    </>
  );
}

export type RankMathFields = {
  seoTitle: string;
  seoDescription: string;
  slug: string;
  focusKeywords: string[];
  canonicalUrl: string;
  noindex: boolean;
};

export function RankMathPanel({
  result,
  fields,
  onChange,
  title,
  excerpt,
  siteUrl,
  siteTitle,
  minScore,
  isPage,
}: {
  result: SeoResult;
  fields: RankMathFields;
  onChange: (f: Partial<RankMathFields>) => void;
  title: string;
  excerpt: string;
  siteUrl: string;
  siteTitle: string;
  minScore: number;
  isPage: boolean;
}) {
  const [tab, setTab] = useState<"general" | "advanced" | "social">("general");
  const [editing, setEditing] = useState(false);
  const [kwInput, setKwInput] = useState("");
  const band = scoreBand(result.keyword ? result.score : null);
  const seoTitle = fields.seoTitle || title;
  const desc = fields.seoDescription || excerpt;
  const host = siteUrl.replace(/^https?:\/\//, "").replace(/\/$/, "");

  function addKeyword(raw: string) {
    const parts = raw.split(",").map((k) => k.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...fields.focusKeywords];
    for (const p of parts) if (!next.some((k) => k.toLowerCase() === p.toLowerCase()) && next.length < 5) next.push(p);
    onChange({ focusKeywords: next });
    setKwInput("");
  }

  const groups: CheckGroup[] = ["basic", "additional", "title", "readability"];

  return (
    <div className="postbox" id="rank-math-metabox">
      <div className="postbox-header">
        <h2 className="hndle rm-header">
          Rank Math SEO
          <span className={`rank-math-score ${band}`}>{result.keyword ? `${result.score} / 100` : "N/A"}</span>
        </h2>
      </div>
      <div className="inside">
        <div className="rm-tabs" role="tablist">
          {(["general", "advanced", "social"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>
              {t === "general" ? "General" : t === "advanced" ? "Advanced" : "Social"}
            </button>
          ))}
        </div>

        {tab === "general" && (
          <>
            <div className="rm-snippet" aria-label="Preview of the Google search result">
              <div className="rm-url">
                <span className="fav">🌿</span>
                <span>
                  {siteTitle}
                  <small>
                    {host} › {fields.slug || "…"}
                  </small>
                </span>
              </div>
              <div className="rm-title">{highlight(`${seoTitle} | ${siteTitle}`, result.keyword)}</div>
              <div className="rm-desc">{desc ? highlight(desc.length > 160 ? `${desc.slice(0, 157)}…` : desc, result.keyword) : "Add a meta description to control what shows here."}</div>
            </div>
            <p>
              <button type="button" className="button" onClick={() => setEditing((e) => !e)} aria-expanded={editing}>
                {editing ? "Close Snippet Editor" : "Edit Snippet"}
              </button>
            </p>
            {editing && (
              <div style={{ maxWidth: 640 }}>
                <div className="rm-field">
                  <label htmlFor="rm-title">
                    Title <span className="rm-counter">{seoTitle.length} / 60 (pixels: about {Math.round(seoTitle.length * 9)} / 580)</span>
                  </label>
                  <input id="rm-title" type="text" value={fields.seoTitle} placeholder={title} onChange={(e) => onChange({ seoTitle: e.target.value })} />
                  <Counter value={seoTitle.length} max={70} ok={[30, 60]} />
                  <p className="description">Shown as the page title in search results. Starts with the focus keyword for the best score.</p>
                </div>
                <div className="rm-field">
                  <label htmlFor="rm-slug">
                    Permalink <span className="rm-counter">{fields.slug.length} / 75</span>
                  </label>
                  <input id="rm-slug" type="text" value={fields.slug} onChange={(e) => onChange({ slug: e.target.value })} />
                  <Counter value={fields.slug.length} max={75} ok={[3, 75]} />
                </div>
                <div className="rm-field">
                  <label htmlFor="rm-desc">
                    Description <span className="rm-counter">{desc.length} / 160</span>
                  </label>
                  <textarea id="rm-desc" rows={3} value={fields.seoDescription} placeholder={excerpt} onChange={(e) => onChange({ seoDescription: e.target.value })} />
                  <Counter value={desc.length} max={170} ok={[120, 160]} />
                </div>
              </div>
            )}

            <div className="rm-field">
              <label htmlFor="rm-kw">Focus Keyword</label>
              <div className="rm-keywords">
                {fields.focusKeywords.map((k, i) => (
                  <span key={k} className={`rm-keyword-chip${i === 0 ? " primary" : ""}`} title={i === 0 ? "Primary focus keyword" : "Secondary keyword"}>
                    {k}
                    <button type="button" aria-label={`Remove ${k}`} onClick={() => onChange({ focusKeywords: fields.focusKeywords.filter((x) => x !== k) })}>
                      ×
                    </button>
                  </span>
                ))}
                <input
                  id="rm-kw"
                  type="text"
                  value={kwInput}
                  placeholder={fields.focusKeywords.length ? "Add a secondary keyword" : "Example: indoor herb garden"}
                  onChange={(e) => {
                    if (e.target.value.includes(",")) addKeyword(e.target.value);
                    else setKwInput(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addKeyword(kwInput);
                    }
                    if (e.key === "Backspace" && !kwInput && fields.focusKeywords.length) {
                      onChange({ focusKeywords: fields.focusKeywords.slice(0, -1) });
                    }
                  }}
                  onBlur={() => addKeyword(kwInput)}
                />
              </div>
              <p className="description">
                Press Enter to add. The first keyword is scored; the others are tracked as secondary keywords, like your content pipeline&apos;s
                rank_math_focus_keyword.
              </p>
            </div>

            {!result.keyword ? (
              <div className="notice notice-info"><p>Add a focus keyword to see the SEO analysis.</p></div>
            ) : (
              <>
                {!isPage && result.score < minScore && (
                  <div className="notice notice-warning">
                    <p>
                      This post scores <strong>{result.score}</strong>. Posts need <strong>{minScore}</strong> or more to be published. Fix the red items
                      below.
                    </p>
                  </div>
                )}
                {groups.map((g) => {
                  const list = result.checks.filter((c) => c.group === g);
                  const errors = list.filter((c) => c.status !== "pass").length;
                  return (
                    <details key={g} className="rm-group" open={g === "basic" || errors > 0}>
                      <summary>
                        {GROUP_LABELS[g]}
                        <span className={`rm-errors${errors ? "" : " ok"}`}>{errors ? `${errors} Error${errors > 1 ? "s" : ""}` : "All Good"}</span>
                      </summary>
                      <ul>
                        {list.map((c) => (
                          <li key={c.id}>
                            <span className={`rm-icon ${c.status}`} aria-label={c.status}>
                              {c.status === "pass" ? "✓" : c.status === "warn" ? "!" : "✕"}
                            </span>
                            <span>{c.message}</span>
                          </li>
                        ))}
                      </ul>
                    </details>
                  );
                })}
                <details className="rm-group">
                  <summary>
                    Content pipeline checks (n8n)
                    <span className={`rm-errors${result.pipeline.every((p) => p.passed) ? " ok" : ""}`}>
                      {result.pipeline.filter((p) => !p.passed).length || "All Good"}
                      {result.pipeline.some((p) => !p.passed) ? " to review" : ""}
                    </span>
                  </summary>
                  <ul>
                    {result.pipeline.map((p) => (
                      <li key={p.id}>
                        <span className={`rm-icon ${p.passed ? "pass" : "warn"}`}>{p.passed ? "✓" : "!"}</span>
                        <span>
                          {p.label}
                          {p.detail ? <span style={{ color: "#646970" }}> ({p.detail})</span> : null}
                        </span>
                      </li>
                    ))}
                    <li>
                      <span className="rm-icon pass">i</span>
                      <span style={{ color: "#646970" }}>
                        {result.stats.words} words · keyword density {result.stats.density}% ({result.stats.keywordCount}×) · Flesch reading ease{" "}
                        {result.stats.fleschReadingEase} · {result.stats.internalLinks} internal / {result.stats.externalLinks} external links. These
                        checks match the Validate Rank Math Content Requirements node and don&apos;t change the score.
                      </span>
                    </li>
                  </ul>
                </details>
              </>
            )}
          </>
        )}

        {tab === "advanced" && (
          <table className="form-table" role="presentation">
            <tbody>
              <tr>
                <th scope="row">Robots Meta</th>
                <td>
                  <label>
                    <input type="checkbox" checked={!fields.noindex} onChange={(e) => onChange({ noindex: !e.target.checked })} /> Index
                  </label>
                  <br />
                  <label>
                    <input type="checkbox" checked={fields.noindex} onChange={(e) => onChange({ noindex: e.target.checked })} /> No Index
                  </label>
                  <p className="description">No Index hides this page from search engines and the sitemap.</p>
                </td>
              </tr>
              <tr>
                <th scope="row">
                  <label htmlFor="rm-canonical">Canonical URL</label>
                </th>
                <td>
                  <input id="rm-canonical" type="text" className="large-text" value={fields.canonicalUrl} placeholder={`${siteUrl}/${fields.slug}/`} onChange={(e) => onChange({ canonicalUrl: e.target.value })} />
                  <p className="description">Leave empty to use this page&apos;s own URL.</p>
                </td>
              </tr>
            </tbody>
          </table>
        )}

        {tab === "social" && (
          <div style={{ maxWidth: 520 }}>
            <p className="description">Facebook and X use the SEO title, description and featured image (rank_math_facebook_* and rank_math_twitter_* in your pipeline).</p>
            <div style={{ border: "1px solid #dcdcde", borderRadius: 6, overflow: "hidden" }}>
              <div style={{ background: "#f0f0f1", aspectRatio: "1.91", display: "flex", alignItems: "center", justifyContent: "center", color: "#646970" }}>
                Featured image
              </div>
              <div style={{ padding: "10px 12px", background: "#f2f3f5" }}>
                <div style={{ fontSize: 12, color: "#606770", textTransform: "uppercase" }}>{host}</div>
                <div style={{ fontWeight: 600, color: "#1d2129", fontSize: 16 }}>{seoTitle}</div>
                <div style={{ color: "#606770", fontSize: 14 }}>{desc.slice(0, 110)}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
