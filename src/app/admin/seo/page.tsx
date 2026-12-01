import { ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { site } from "@/lib/site";
import { analyzeSeo, scoreBand } from "@/lib/seo/analyze";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { recalculateScores } from "../actions";
import { Notice, ScoreBadge } from "../_components/ui";

export const metadata: Metadata = { title: "SEO Analyzer" };

export default async function SeoAnalyzer({ searchParams }: { searchParams: Promise<{ recalculated?: string; filter?: string }> }) {
  await requireCap("edit_others_posts");
  const sp = await searchParams;
  const settings = await getSettings();
  const all = await db.select().from(posts).where(ne(posts.status, "trash"));
  const kw = (k: string | null) => (k ?? "").split(",")[0].trim();
  const rows = all
    .map((p) => {
      const others = all.filter((o) => o.id !== p.id && o.type === "post").map((o) => kw(o.focusKeyword)).filter(Boolean);
      const r = analyzeSeo({ ...p, otherKeywords: others, siteUrl: site.url });
      const score = p.focusKeyword ? r.score : null;
      return { p, r, score, band: scoreBand(score) };
    })
    .sort((a, b) => (a.score ?? -1) - (b.score ?? -1));
  const posts_ = rows.filter((x) => x.p.type === "post");
  const avg = posts_.length ? Math.round(posts_.reduce((s, x) => s + (x.score ?? 0), 0) / posts_.length) : 0;
  const counts = {
    good: posts_.filter((x) => (x.score ?? 0) >= 80).length,
    ok: posts_.filter((x) => (x.score ?? 0) >= 50 && (x.score ?? 0) < 80).length,
    bad: posts_.filter((x) => x.score !== null && x.score < 50).length,
    none: posts_.filter((x) => x.score === null).length,
  };
  const shown = rows.filter((x) =>
    sp.filter === "below" ? x.p.type === "post" && (x.score ?? 0) < settings.seoMinScore : sp.filter === "pages" ? x.p.type === "page" : sp.filter === "posts" ? x.p.type === "post" : true,
  );

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">SEO Analyzer</h1>
      <form action={recalculateScores} style={{ display: "inline" }}>
        <button className="page-title-action">Recalculate scores</button>
      </form>
      <hr className="wp-header-end" />
      {sp.recalculated && <Notice>Recalculated the SEO score of {sp.recalculated} items.</Notice>}

      <div className="postbox" style={{ marginTop: 16 }}>
        <div className="inside">
          <div className="rm-stat-grid">
            <div className="rm-stat"><strong>{avg}</strong><span>Average post score</span></div>
            <div className="rm-stat"><strong>{counts.good}</strong><span>Good (80+)</span></div>
            <div className="rm-stat"><strong>{counts.ok}</strong><span>Need work (50–79)</span></div>
            <div className="rm-stat"><strong>{counts.bad + counts.none}</strong><span>Poor or no keyword</span></div>
          </div>
          <p className="description" style={{ marginBottom: 0 }}>
            Posts need {settings.seoMinScore}+ to publish ({settings.seoEnforcement === "block" ? "enforced" : settings.seoEnforcement === "warn" ? "warning only" : "off"}).{" "}
            <Link href="/admin/seo/settings/">Change this</Link>
          </p>
        </div>
      </div>

      <ul className="subsubsub">
        {[
          ["", "All", rows.length],
          ["posts", "Posts", posts_.length],
          ["pages", "Pages", rows.length - posts_.length],
          ["below", "Below threshold", posts_.filter((x) => (x.score ?? 0) < settings.seoMinScore).length],
        ].map(([k, label, n], i, arr) => (
          <li key={String(k)}>
            <Link href={k ? `/admin/seo/?filter=${k}` : "/admin/seo/"} className={(sp.filter ?? "") === k ? "current" : ""}>
              {label} <span className="count">({n})</span>
            </Link>
            {i < arr.length - 1 ? " |" : ""}
          </li>
        ))}
      </ul>

      <table className="wp-list-table widefat striped">
        <thead>
          <tr>
            <th scope="col" style={{ width: "28%" }}>Title</th>
            <th scope="col">Focus keyword</th>
            <th scope="col" style={{ width: 90 }}>Score</th>
            <th scope="col" style={{ width: "36%" }}>Top issues</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr><td colSpan={4}>Nothing to show.</td></tr>
          )}
          {shown.map(({ p, r, score }) => {
            const issues = r.checks.filter((c) => c.status !== "pass").sort((a, b) => b.weight * (1 - b.earned) - a.weight * (1 - a.earned)).slice(0, 3);
            const edit = `/admin/${p.type === "page" ? "pages" : "posts"}/${p.id}/#rank-math-metabox`;
            return (
              <tr key={p.id}>
                <td>
                  <strong><Link href={edit}>{p.title}</Link></strong>
                  {p.status !== "published" && <span className="post-state"> — {p.status === "draft" ? "Draft" : "Pending"}</span>}
                  {p.type === "page" && <span className="post-state"> — Page</span>}
                </td>
                <td>{kw(p.focusKeyword) || <em style={{ color: "#d63638" }}>Not set</em>}</td>
                <td><ScoreBadge score={score} href={edit} /></td>
                <td>
                  {!p.focusKeyword ? (
                    "Add a focus keyword."
                  ) : issues.length === 0 ? (
                    <span style={{ color: "#00a32a" }}>All checks pass.</span>
                  ) : (
                    <ul style={{ margin: 0, paddingLeft: 18, listStyle: "disc" }}>
                      {issues.map((c) => <li key={c.id}>{c.message}</li>)}
                    </ul>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
