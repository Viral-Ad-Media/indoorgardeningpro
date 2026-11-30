"use client";
import Link from "next/link";
import { useActionState, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { analyzeSeo } from "@/lib/seo/analyze";
import { autosavePost, savePost, setPostStatus, type SaveState } from "../actions";
import { previewMarkdown } from "../preview-action";
import { Icon } from "./icons";
import { MediaModal } from "./media-modal";
import { RankMathPanel, type RankMathFields } from "./rank-math-panel";

export type EditorPost = {
  id: number;
  type: "post" | "page";
  title: string;
  slug: string;
  excerpt: string;
  body: string;
  status: "draft" | "pending" | "published" | "trash";
  featuredImage: string | null;
  featuredImageAlt: string | null;
  categoryId: number | null;
  seoTitle: string | null;
  seoDescription: string | null;
  focusKeyword: string | null;
  canonicalUrl: string | null;
  noindex: boolean;
  showToc: boolean;
  publishedAt: string | null;
  updatedAt: string;
};

type Props = {
  type: "post" | "page";
  post?: EditorPost;
  tags: string[];
  popularTags: string[];
  categories: { id: number; name: string }[];
  products: { id: number; name: string }[];
  otherKeywords: string[];
  siteUrl: string;
  siteTitle: string;
  minScore: number;
  enforcement: "block" | "warn" | "off";
  canPublish: boolean;
  revisionCount: number;
  lastEditedBy?: string;
  autosave?: { title: string; excerpt: string; body: string; createdAt: string } | null;
};

const STATUS_LABEL = { draft: "Draft", pending: "Pending Review", published: "Published", trash: "Trash" };

function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/&[a-z]+;/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function PostEditor(props: Props) {
  const { post, type } = props;
  const isPage = type === "page";
  const noun = isPage ? "Page" : "Post";
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePost.bind(null, post?.id ?? null), undefined);

  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!post);
  const [editingSlug, setEditingSlug] = useState(false);
  const [body, setBody] = useState(post?.body ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [featuredImage, setFeaturedImage] = useState(post?.featuredImage ?? "");
  const [featuredImageAlt, setFeaturedImageAlt] = useState(post?.featuredImageAlt ?? "");
  const [categoryId, setCategoryId] = useState<number | "">(post?.categoryId ?? "");
  const [tags, setTags] = useState<string[]>(props.tags);
  const [tagInput, setTagInput] = useState("");
  const [showPopular, setShowPopular] = useState(false);
  const [status, setStatus] = useState<"draft" | "pending" | "published">(post && post.status !== "trash" ? post.status : "draft");
  const [editStatus, setEditStatus] = useState(false);
  const [publishedAt, setPublishedAt] = useState(toLocalInput(post?.publishedAt ?? null));
  const [editDate, setEditDate] = useState(false);
  const [showToc, setShowToc] = useState(post?.showToc ?? true);
  const [seo, setSeo] = useState<RankMathFields>({
    seoTitle: post?.seoTitle ?? "",
    seoDescription: post?.seoDescription ?? "",
    slug: post?.slug ?? "",
    focusKeywords: (post?.focusKeyword ?? "").split(",").map((k) => k.trim()).filter(Boolean),
    canonicalUrl: post?.canonicalUrl ?? "",
    noindex: post?.noindex ?? false,
  });
  const [mode, setMode] = useState<"text" | "preview">("text");
  const [previewHtml, setPreviewHtml] = useState("");
  const [modal, setModal] = useState<null | "insert" | "featured" | "gallery">(null);
  const [dirty, setDirty] = useState(false);
  const [autosavedAt, setAutosavedAt] = useState<string | null>(null);
  const [autosaveDismissed, setAutosaveDismissed] = useState(false);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const submitting = useRef(false);

  // Keep slug in sync with the title until it is edited by hand (WordPress behaviour).
  const effectiveSlug = slugTouched ? slug : slugify(title);
  useEffect(() => {
    setSeo((s) => (s.slug === effectiveSlug ? s : { ...s, slug: effectiveSlug }));
  }, [effectiveSlug]);

  const mark = () => setDirty(true);

  /* Live Rank Math analysis */
  const deferred = useDeferredValue({ title, body, excerpt, featuredImage, featuredImageAlt, seo, effectiveSlug });
  const result = useMemo(
    () =>
      analyzeSeo({
        type,
        title: deferred.title,
        body: deferred.body,
        excerpt: deferred.excerpt,
        slug: deferred.effectiveSlug,
        seoTitle: deferred.seo.seoTitle,
        seoDescription: deferred.seo.seoDescription,
        focusKeyword: deferred.seo.focusKeywords.join(","),
        featuredImage: deferred.featuredImage,
        featuredImageAlt: deferred.featuredImageAlt,
        otherKeywords: props.otherKeywords,
        siteUrl: props.siteUrl,
      }),
    [deferred, type, props.otherKeywords, props.siteUrl],
  );
  const gated = !isPage && props.enforcement === "block" && (!result.keyword || result.score < props.minScore);

  /* Preview tab renders through the same sanitizer as the live site */
  useEffect(() => {
    if (mode !== "preview") return;
    let alive = true;
    previewMarkdown(body).then((html) => alive && setPreviewHtml(html));
    return () => {
      alive = false;
    };
  }, [mode, body]);

  /* Autosave every 60 seconds while there are unsaved changes */
  const latest = useRef({ title, excerpt, body, seo, featuredImage, featuredImageAlt });
  latest.current = { title, excerpt, body, seo, featuredImage, featuredImageAlt };
  useEffect(() => {
    if (!dirty) return;
    const key = `igp-autosave-${post?.id ?? `new-${type}`}`;
    const t = setInterval(async () => {
      const l = latest.current;
      try {
        localStorage.setItem(key, JSON.stringify({ ...l, at: Date.now() }));
      } catch {}
      if (post?.id) {
        const r = await autosavePost(post.id, {
          title: l.title,
          excerpt: l.excerpt,
          body: l.body,
          meta: { seoTitle: l.seo.seoTitle, seoDescription: l.seo.seoDescription, focusKeyword: l.seo.focusKeywords.join(",") },
        });
        if (r.ok && "at" in r) setAutosavedAt(r.at as string);
      } else {
        setAutosavedAt(new Date().toISOString());
      }
    }, 60_000);
    return () => clearInterval(t);
  }, [dirty, post?.id, type]);

  /* Warn before leaving with unsaved changes */
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty && !submitting.current) e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // A new post restored from the browser's local backup.
  const [localBackup, setLocalBackup] = useState<{ title: string; body: string; excerpt: string } | null>(null);
  useEffect(() => {
    if (post) return;
    try {
      const raw = localStorage.getItem(`igp-autosave-new-${type}`);
      if (raw) setLocalBackup(JSON.parse(raw));
    } catch {}
  }, [post, type]);

  useEffect(() => {
    if (state) submitting.current = false;
  }, [state]);

  /* Quicktags */
  function wrap(before: string, after = "", placeholder = "") {
    const ta = textarea.current;
    if (!ta) return;
    const { selectionStart: s, selectionEnd: e } = ta;
    const sel = body.slice(s, e) || placeholder;
    const next = body.slice(0, s) + before + sel + after + body.slice(e);
    setBody(next);
    mark();
    requestAnimationFrame(() => {
      ta.focus();
      ta.setSelectionRange(s + before.length, s + before.length + sel.length);
    });
  }
  function insertBlock(text: string) {
    const ta = textarea.current;
    const pos = ta ? ta.selectionStart : body.length;
    const pre = body.slice(0, pos);
    const lead = pre.length === 0 || pre.endsWith("\n\n") ? "" : pre.endsWith("\n") ? "\n" : "\n\n";
    const next = `${pre}${lead}${text}\n\n${body.slice(pos).replace(/^\n+/, "")}`;
    setBody(next);
    mark();
    setMode("text");
  }
  function linePrefix(prefix: string) {
    const ta = textarea.current;
    if (!ta) return;
    const s = body.lastIndexOf("\n", ta.selectionStart - 1) + 1;
    setBody(body.slice(0, s) + prefix + body.slice(s));
    mark();
  }

  const productOptions = props.products;
  const [productPick, setProductPick] = useState("");

  const titleText = post ? `Edit ${noun}` : `Add New ${noun}`;
  const words = result.stats.words;

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">{titleText}</h1>
      {post && (
        <Link href={isPage ? "/admin/pages/new/" : "/admin/posts/new/"} className="page-title-action">
          Add New {noun}
        </Link>
      )}
      <hr className="wp-header-end" />

      {state?.error && (
        <div className="notice notice-error" role="alert">
          <p>{state.error}</p>
          {state.failed && state.failed.length > 0 && (
            <ul>
              {state.failed.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          )}
        </div>
      )}
      {props.autosave && !autosaveDismissed && (
        <div className="notice notice-warning">
          <p>
            There is an autosave of this {noun.toLowerCase()} that is more recent than the version below.{" "}
            <button
              type="button"
              className="button-link"
              onClick={() => {
                setTitle(props.autosave!.title);
                setExcerpt(props.autosave!.excerpt);
                setBody(props.autosave!.body);
                setAutosaveDismissed(true);
                mark();
              }}
            >
              Restore the autosave
            </button>{" "}
            or{" "}
            <button type="button" className="button-link" onClick={() => setAutosaveDismissed(true)}>
              dismiss it
            </button>
            .
          </p>
        </div>
      )}
      {localBackup && !post && (
        <div className="notice notice-info">
          <p>
            The backup of this {noun.toLowerCase()} in your browser is different from the version below.{" "}
            <button
              type="button"
              className="button-link"
              onClick={() => {
                setTitle(localBackup.title);
                setBody(localBackup.body);
                setExcerpt(localBackup.excerpt);
                setLocalBackup(null);
                mark();
              }}
            >
              Restore the backup
            </button>{" "}
            or{" "}
            <button
              type="button"
              className="button-link"
              onClick={() => {
                try {
                  localStorage.removeItem(`igp-autosave-new-${type}`);
                } catch {}
                setLocalBackup(null);
              }}
            >
              discard it
            </button>
            .
          </p>
        </div>
      )}

      <form
        action={(fd) => {
          submitting.current = true;
          setDirty(false);
          try {
            localStorage.removeItem(`igp-autosave-${post?.id ?? `new-${type}`}`);
          } catch {}
          formAction(fd);
        }}
        id="post"
      >
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="slug" value={effectiveSlug} />
        <input type="hidden" name="body" value={body} />
        <input type="hidden" name="excerpt" value={excerpt} />
        <input type="hidden" name="featuredImage" value={featuredImage} />
        <input type="hidden" name="featuredImageAlt" value={featuredImageAlt} />
        <input type="hidden" name="categoryId" value={categoryId} />
        <input type="hidden" name="tags" value={tags.join(",")} />
        <input type="hidden" name="status" value={status} />
        <input type="hidden" name="publishedAt" value={publishedAt} />
        <input type="hidden" name="seoTitle" value={seo.seoTitle} />
        <input type="hidden" name="seoDescription" value={seo.seoDescription} />
        <input type="hidden" name="focusKeyword" value={seo.focusKeywords.join(",")} />
        <input type="hidden" name="canonicalUrl" value={seo.canonicalUrl} />
        {seo.noindex && <input type="hidden" name="noindex" value="on" />}
        {showToc && <input type="hidden" name="showToc" value="on" />}

        <div id="poststuff">
          <div id="post-body">
            <div id="post-body-content">
              <div id="titlediv">
                <label className="screen-reader-text" htmlFor="title">Add title</label>
                <input
                  type="text"
                  name="title"
                  id="title"
                  value={title}
                  placeholder="Add title"
                  autoComplete="off"
                  spellCheck
                  onChange={(e) => {
                    setTitle(e.target.value);
                    mark();
                  }}
                />
                {(title || post) && (
                  <div id="edit-slug-box">
                    <strong>Permalink:</strong>
                    {editingSlug ? (
                      <>
                        <span>{props.siteUrl}/</span>
                        <input
                          type="text"
                          value={slug || effectiveSlug}
                          onChange={(e) => {
                            setSlug(e.target.value);
                            setSlugTouched(true);
                            mark();
                          }}
                          aria-label="URL slug"
                        />
                        /
                        <button
                          type="button"
                          className="button button-small"
                          onClick={() => {
                            setSlug(slugify(slug || effectiveSlug));
                            setEditingSlug(false);
                          }}
                        >
                          OK
                        </button>
                      </>
                    ) : (
                      <>
                        <a href={post?.status === "published" ? `/${post.slug}/` : post ? `/preview/${post.id}/` : "#"} target="_blank" rel="noreferrer">
                          {props.siteUrl}/<strong>{effectiveSlug}</strong>/
                        </a>
                        <button
                          type="button"
                          className="button button-small"
                          onClick={() => {
                            setSlug(effectiveSlug);
                            setEditingSlug(true);
                          }}
                          aria-label="Edit permalink"
                        >
                          Edit
                        </button>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div id="postdivrich">
                <div className="wp-editor-tools">
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
                    <button type="button" className="button" onClick={() => setModal("insert")}>
                      <span style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
                        <Icon name="media" className="" /> Add Media
                      </span>
                    </button>
                    <button type="button" className="button" onClick={() => setModal("gallery")}>Add Gallery</button>
                    {productOptions.length > 0 && (
                      <span style={{ display: "inline-flex", gap: 4 }}>
                        <select value={productPick} onChange={(e) => setProductPick(e.target.value)} aria-label="Affiliate product">
                          <option value="">Affiliate product…</option>
                          {productOptions.map((p) => (
                            <option key={p.id} value={p.id}>{p.name}</option>
                          ))}
                        </select>
                        <button
                          type="button"
                          className="button"
                          disabled={!productPick}
                          onClick={() => {
                            insertBlock(`[product id="${productPick}"]`);
                            setProductPick("");
                          }}
                        >
                          Insert
                        </button>
                      </span>
                    )}
                  </div>
                  <div className="wp-editor-tabs">
                    <button type="button" className={`wp-switch-editor${mode === "preview" ? " active" : ""}`} onClick={() => setMode("preview")}>
                      Visual
                    </button>
                    <button type="button" className={`wp-switch-editor${mode === "text" ? " active" : ""}`} onClick={() => setMode("text")}>
                      Text
                    </button>
                  </div>
                </div>
                <div className="wp-editor-container">
                  {mode === "text" ? (
                    <>
                      <div className="quicktags-toolbar" role="toolbar" aria-label="Formatting">
                        <button type="button" className="ed_button" onClick={() => wrap("**", "**", "bold text")} style={{ fontWeight: 700 }}>b</button>
                        <button type="button" className="ed_button" onClick={() => wrap("*", "*", "italic text")} style={{ fontStyle: "italic" }}>i</button>
                        <button type="button" className="ed_button" onClick={() => linePrefix("## ")}>H2</button>
                        <button type="button" className="ed_button" onClick={() => linePrefix("### ")}>H3</button>
                        <button
                          type="button"
                          className="ed_button"
                          onClick={() => {
                            const url = window.prompt("Enter the destination URL (start with / for links on this site)", "https://");
                            if (url) wrap("[", `](${url})`, "link text");
                          }}
                        >
                          link
                        </button>
                        <button type="button" className="ed_button" onClick={() => linePrefix("> ")}>b-quote</button>
                        <button type="button" className="ed_button" onClick={() => linePrefix("- ")}>ul</button>
                        <button type="button" className="ed_button" onClick={() => linePrefix("1. ")}>ol</button>
                        <button type="button" className="ed_button" onClick={() => wrap("`", "`", "code")}>code</button>
                        <button type="button" className="ed_button" onClick={() => setModal("insert")}>img</button>
                        <button type="button" className="ed_button" onClick={() => insertBlock("[columns]\nLeft column text.\n[column]\nRight column text.\n[/columns]")}>columns</button>
                        <button
                          type="button"
                          className="ed_button"
                          onClick={() => {
                            const url = window.prompt("Button link", "https://");
                            if (!url) return;
                            const text = window.prompt("Button text", "Learn more") || "Learn more";
                            insertBlock(`[button url="${url}" text="${text.replace(/"/g, "'")}" style="primary" align="center"]`);
                          }}
                        >
                          button
                        </button>
                        <button
                          type="button"
                          className="ed_button"
                          onClick={() => {
                            const url = window.prompt("YouTube or Vimeo link");
                            if (url) insertBlock(`[embed url="${url}"]`);
                          }}
                        >
                          video
                        </button>
                        <button type="button" className="ed_button" onClick={() => insertBlock("| Column | Column |\n| --- | --- |\n| Cell | Cell |")}>table</button>
                      </div>
                      <label htmlFor="content" className="screen-reader-text">Content</label>
                      <textarea
                        ref={textarea}
                        id="content"
                        className="wp-editor-area"
                        value={body}
                        onChange={(e) => {
                          setBody(e.target.value);
                          mark();
                        }}
                        spellCheck
                      />
                    </>
                  ) : (
                    <div className="wp-editor-preview" dangerouslySetInnerHTML={{ __html: previewHtml || "<p>Loading preview…</p>" }} />
                  )}
                </div>
                <div id="post-status-info">
                  <span>Word count: {words}</span>
                  <span>
                    {autosavedAt
                      ? `Draft saved at ${new Date(autosavedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`
                      : post
                        ? `Last edited${props.lastEditedBy ? ` by ${props.lastEditedBy}` : ""} on ${new Date(post.updatedAt).toLocaleString()}`
                        : ""}
                  </span>
                </div>
              </div>

              <div className="postbox" style={{ marginTop: 20 }}>
                <div className="postbox-header">
                  <h2 className="hndle">Excerpt</h2>
                </div>
                <div className="inside">
                  <label className="screen-reader-text" htmlFor="excerpt">Excerpt</label>
                  <textarea
                    id="excerpt"
                    rows={2}
                    style={{ width: "100%" }}
                    value={excerpt}
                    onChange={(e) => {
                      setExcerpt(e.target.value);
                      mark();
                    }}
                  />
                  <p className="description">A short summary shown under the title and on post cards. Used as the meta description if none is set.</p>
                </div>
              </div>

              <RankMathPanel
                result={result}
                fields={seo}
                onChange={(f) => {
                  setSeo((s) => ({ ...s, ...f }));
                  if (f.slug !== undefined) {
                    setSlug(f.slug);
                    setSlugTouched(true);
                  }
                  mark();
                }}
                title={title}
                excerpt={excerpt}
                siteUrl={props.siteUrl}
                siteTitle={props.siteTitle}
                minScore={props.minScore}
                isPage={isPage}
              />
            </div>

            <div id="postbox-container-1">
              {/* Publish */}
              <div id="submitdiv" className="postbox">
                <div className="postbox-header">
                  <h2 className="hndle">{post?.status === "published" ? "Update" : "Publish"}</h2>
                </div>
                <div className="inside">
                  <div id="minor-publishing-actions">
                    {status !== "published" ? (
                      <button type="submit" name="intent" value="draft" className="button" disabled={pending}>
                        Save {status === "pending" ? "as Pending" : "Draft"}
                      </button>
                    ) : (
                      <span />
                    )}
                    {post && (
                      <a className="button" href={`/preview/${post.id}/`} target="_blank" rel="noreferrer">
                        Preview{post.status === "published" ? " Changes" : ""}
                      </a>
                    )}
                  </div>
                  <div id="misc-publishing-actions">
                    <div className="misc-pub-section">
                      <Icon name="pin" /> Status: <strong>{STATUS_LABEL[status]}</strong>
                      {!editStatus ? (
                        <button type="button" className="button-link" onClick={() => setEditStatus(true)}>Edit</button>
                      ) : (
                        <span style={{ display: "flex", gap: 4 }}>
                          <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Set status">
                            {post?.status === "published" && <option value="published">Published</option>}
                            <option value="pending">Pending Review</option>
                            <option value="draft">Draft</option>
                          </select>
                          <button type="button" className="button" onClick={() => setEditStatus(false)}>OK</button>
                        </span>
                      )}
                    </div>
                    <div className="misc-pub-section">
                      <Icon name="visibility" /> Visibility: <strong>{seo.noindex ? "Public, noindex" : "Public"}</strong>
                    </div>
                    {post && (
                      <div className="misc-pub-section">
                        <Icon name="backup" /> Revisions: <strong>{props.revisionCount}</strong>
                        {props.revisionCount > 0 && <Link href={`/admin/revisions/${post.id}/`}>Browse</Link>}
                      </div>
                    )}
                    <div className="misc-pub-section">
                      <Icon name="calendar" />
                      {publishedAt ? (
                        <>
                          {post?.status === "published" ? "Published on:" : "Publish on:"} <strong>{new Date(publishedAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}</strong>
                        </>
                      ) : (
                        <>
                          Publish <strong>immediately</strong>
                        </>
                      )}
                      {!editDate ? (
                        <button type="button" className="button-link" onClick={() => setEditDate(true)}>Edit</button>
                      ) : (
                        <span style={{ display: "flex", gap: 4, width: "100%" }}>
                          <input type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} aria-label="Publish date" />
                          <button type="button" className="button" onClick={() => setEditDate(false)}>OK</button>
                        </span>
                      )}
                    </div>
                    <div className="misc-pub-section">
                      <Icon name="seo" /> SEO Score:{" "}
                      <span className={`rank-math-score ${result.keyword ? (result.score >= 80 ? "good" : result.score >= 50 ? "ok" : "bad") : "none"}`}>
                        {result.keyword ? `${result.score} / 100` : "N/A"}
                      </span>
                    </div>
                  </div>
                  {!isPage && props.enforcement !== "off" && (
                    <div className={`rm-gate ${!gated ? "ok" : props.enforcement === "warn" ? "warn" : ""}`}>
                      {!gated
                        ? `Ready to publish: SEO score is ${result.score} (minimum ${props.minScore}).`
                        : props.enforcement === "block"
                          ? `Publishing is locked until the SEO score reaches ${props.minScore}. ${result.keyword ? `It is ${result.score} now.` : "Add a focus keyword."} You can still save a draft.`
                          : `The SEO score is below ${props.minScore}. You can publish, but it will be flagged.`}
                    </div>
                  )}
                  <div id="major-publishing-actions">
                    <div>
                      {post && post.status !== "trash" && (
                        <button
                          type="submit"
                          className="button-link submitdelete deletion"
                          formAction={setPostStatus.bind(null, post.id, "trash", isPage ? "/admin/pages/" : "/admin/posts/")}
                          onClick={() => {
                            submitting.current = true;
                          }}
                        >
                          Move to Trash
                        </button>
                      )}
                    </div>
                    {post?.status === "published" ? (
                      <button type="submit" name="intent" value="update" className="button button-primary button-large" disabled={pending || (gated && status === "published")}>
                        {pending ? "Updating…" : "Update"}
                      </button>
                    ) : props.canPublish ? (
                      <button type="submit" name="intent" value="publish" className="button button-primary button-large" disabled={pending || gated} title={gated ? "Raise the SEO score to publish" : undefined}>
                        {pending ? "Publishing…" : "Publish"}
                      </button>
                    ) : (
                      <button type="submit" name="intent" value="pending" className="button button-primary button-large" disabled={pending}>
                        Submit for Review
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {!isPage && (
                <div className="postbox categorydiv">
                  <div className="postbox-header">
                    <h2 className="hndle">Categories</h2>
                  </div>
                  <div className="inside">
                    <div className="tabs-panel">
                      <ul>
                        <li>
                          <label>
                            <input type="radio" name="_cat" checked={categoryId === ""} onChange={() => { setCategoryId(""); mark(); }} /> Uncategorized
                          </label>
                        </li>
                        {props.categories.map((c) => (
                          <li key={c.id}>
                            <label>
                              <input type="radio" name="_cat" checked={categoryId === c.id} onChange={() => { setCategoryId(c.id); mark(); }} /> {c.name}
                            </label>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <p style={{ marginBottom: 0 }}>
                      <Link href="/admin/categories/">+ Add New Category</Link>
                    </p>
                  </div>
                </div>
              )}

              {!isPage && (
                <div className="postbox">
                  <div className="postbox-header">
                    <h2 className="hndle">Tags</h2>
                  </div>
                  <div className="inside">
                    <div style={{ display: "flex", gap: 4 }}>
                      <label htmlFor="new-tag" className="screen-reader-text">Add New Tag</label>
                      <input
                        id="new-tag"
                        type="text"
                        value={tagInput}
                        onChange={(e) => setTagInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            addTags();
                          }
                        }}
                        style={{ flex: 1, minWidth: 0 }}
                      />
                      <button type="button" className="button" onClick={addTags}>Add</button>
                    </div>
                    <p className="description">Separate tags with commas</p>
                    <ul className="tagchecklist" style={{ listStyle: "none", padding: 0 }}>
                      {tags.map((t) => (
                        <li key={t}>
                          <button type="button" className="ntdelbutton" aria-label={`Remove term: ${t}`} onClick={() => { setTags(tags.filter((x) => x !== t)); mark(); }}>
                            ⓧ
                          </button>
                          {t}
                        </li>
                      ))}
                    </ul>
                    {props.popularTags.length > 0 && (
                      <p style={{ marginBottom: 0 }}>
                        <button type="button" className="button-link" onClick={() => setShowPopular((s) => !s)} aria-expanded={showPopular}>
                          Choose from the most used tags
                        </button>
                      </p>
                    )}
                    {showPopular && (
                      <p style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px" }}>
                        {props.popularTags.map((t) => (
                          <button
                            key={t}
                            type="button"
                            className="button-link"
                            onClick={() => {
                              if (!tags.includes(t)) setTags([...tags, t]);
                              mark();
                            }}
                          >
                            {t}
                          </button>
                        ))}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {!isPage && (
                <div className="postbox">
                  <div className="postbox-header">
                    <h2 className="hndle">Table of Contents</h2>
                  </div>
                  <div className="inside">
                    <label>
                      <input type="checkbox" checked={showToc} onChange={(e) => { setShowToc(e.target.checked); mark(); }} /> Show the table of contents on this post
                    </label>
                    <p className="description">Lists the post&apos;s H2 sections at the top of the article. Rank Math counts a table of contents as a readability plus.</p>
                  </div>
                </div>
              )}

              <div className="postbox">
                <div className="postbox-header">
                  <h2 className="hndle">Featured image</h2>
                </div>
                <div className="inside featured-image-preview">
                  {featuredImage ? (
                    <>
                      <button type="button" className="button-link" onClick={() => setModal("featured")} aria-label="Change featured image" style={{ display: "block", width: "100%" }}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={featuredImage} alt={featuredImageAlt} />
                      </button>
                      <label htmlFor="fi-alt" style={{ display: "block", fontWeight: 600, marginBottom: 4 }}>Alt text</label>
                      <input
                        id="fi-alt"
                        type="text"
                        style={{ width: "100%" }}
                        value={featuredImageAlt}
                        onChange={(e) => {
                          setFeaturedImageAlt(e.target.value);
                          mark();
                        }}
                      />
                      <p className="description">Click the image to edit or update</p>
                      <p style={{ marginBottom: 0 }}>
                        <button type="button" className="button-link button-link-delete" onClick={() => { setFeaturedImage(""); setFeaturedImageAlt(""); mark(); }}>
                          Remove featured image
                        </button>
                      </p>
                    </>
                  ) : (
                    <button type="button" className="button-link" onClick={() => setModal("featured")}>
                      Set featured image
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </form>

      {modal && (
        <MediaModal
          title={modal === "featured" ? "Featured image" : modal === "gallery" ? "Create gallery" : "Add Media"}
          button={modal === "featured" ? "Set featured image" : modal === "gallery" ? "Insert gallery" : "Insert into post"}
          multiple={modal === "gallery"}
          imagesOnly={modal !== "insert"}
          onClose={() => setModal(null)}
          onSelect={(items) => {
            if (modal === "featured") {
              setFeaturedImage(items[0].url);
              setFeaturedImageAlt(items[0].alt);
            } else if (modal === "gallery") {
              insertBlock(`[gallery columns="${Math.min(4, Math.max(2, items.length))}"]\n${items.map((i) => `![${i.alt}](${i.url})`).join("\n")}\n[/gallery]`);
            } else {
              const i = items[0];
              insertBlock(i.mimeType.startsWith("image/") ? `![${i.alt}](${i.url})${i.caption ? `\n*${i.caption}*` : ""}` : `[${i.title || i.filename}](${i.url})`);
            }
            mark();
            setModal(null);
          }}
        />
      )}
    </div>
  );

  function addTags() {
    const parts = tagInput.split(",").map((t) => t.trim()).filter(Boolean);
    if (parts.length) {
      setTags([...new Set([...tags, ...parts])]);
      mark();
    }
    setTagInput("");
  }
}
