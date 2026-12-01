import { and, avg, count, desc, eq, isNotNull, lt, ne, sql } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/db";
import { affiliateProducts, categories, media, posts, tags, user } from "@/db/schema";
import { can } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { quickDraft } from "./actions";
import { Icon } from "./_components/icons";
import { Notice, ScoreBadge } from "./_components/ui";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ drafted?: string; denied?: string }> }) {
  const session = await requireCap("read_admin");
  const sp = await searchParams;
  const settings = await getSettings();
  const typeCount = (type: "post" | "page") =>
    db.select({ n: count() }).from(posts).where(and(eq(posts.type, type), eq(posts.status, "published")));

  const [[postN], [pageN], [catN], [tagN], [mediaN], [productN], [userN], recent, drafts, [seoAvg], below, bands] = await Promise.all([
    typeCount("post"),
    typeCount("page"),
    db.select({ n: count() }).from(categories),
    db.select({ n: count() }).from(tags),
    db.select({ n: count() }).from(media),
    db.select({ n: count() }).from(affiliateProducts),
    db.select({ n: count() }).from(user),
    db
      .select({ id: posts.id, title: posts.title, slug: posts.slug, publishedAt: posts.publishedAt })
      .from(posts)
      .where(and(eq(posts.status, "published"), eq(posts.type, "post")))
      .orderBy(desc(posts.publishedAt))
      .limit(5),
    db
      .select({ id: posts.id, title: posts.title, updatedAt: posts.updatedAt, body: posts.body })
      .from(posts)
      .where(and(eq(posts.status, "draft"), eq(posts.type, "post"), eq(posts.authorId, session.user.id)))
      .orderBy(desc(posts.updatedAt))
      .limit(3),
    db
      .select({ v: avg(posts.seoScore) })
      .from(posts)
      .where(and(eq(posts.type, "post"), ne(posts.status, "trash"), isNotNull(posts.seoScore))),
    db
      .select({ id: posts.id, title: posts.title, score: posts.seoScore, status: posts.status })
      .from(posts)
      .where(
        and(
          eq(posts.type, "post"),
          ne(posts.status, "trash"),
          sql`coalesce(${posts.seoScore}, 0) < ${settings.seoMinScore}`,
        ),
      )
      .orderBy(sql`coalesce(${posts.seoScore}, 0)`)
      .limit(8),
    db
      .select({
        good: sql<number>`count(*) filter (where ${posts.seoScore} >= 80)::int`,
        ok: sql<number>`count(*) filter (where ${posts.seoScore} >= 50 and ${posts.seoScore} < 80)::int`,
        bad: sql<number>`count(*) filter (where ${posts.seoScore} < 50)::int`,
        none: sql<number>`count(*) filter (where ${posts.seoScore} is null)::int`,
      })
      .from(posts)
      .where(and(eq(posts.type, "post"), ne(posts.status, "trash"))),
  ]);
  const b = bands[0];
  const totalBand = b.good + b.ok + b.bad + b.none || 1;
  void lt;

  const glance: [string, number, string, Parameters<typeof Icon>[0]["name"]][] = [
    ["Post", postN.n, "/admin/posts/", "posts"],
    ["Page", pageN.n, "/admin/pages/", "pages"],
    ["Category", catN.n, "/admin/categories/", "posts"],
    ["Tag", tagN.n, "/admin/tags/", "posts"],
    ["Media item", mediaN.n, "/admin/media/", "media"],
    ["Affiliate product", productN.n, "/admin/products/", "products"],
  ];

  return (
    <div className="wrap">
      <h1>Dashboard</h1>
      {sp.denied && <Notice type="error">Sorry, you are not allowed to access that page.</Notice>}
      {sp.drafted && <Notice>Draft saved.</Notice>}

      <div className="welcome-panel">
        <div className="welcome-panel-content">
          <h2>Welcome to {settings.siteTitle}!</h2>
          <p>Write, optimize and publish. Every post is checked against the Rank Math rules before it goes live.</p>
        </div>
        <div className="welcome-panel-columns">
          <div>
            <h3>Author rich content</h3>
            <Link href="/admin/posts/new/">Write your first blog post</Link>
            {can(session.user, "edit_pages") && <Link href="/admin/pages/new/">Add an about page</Link>}
            {can(session.user, "edit_pages") && <Link href="/admin/products/new/">Add an affiliate product</Link>}
          </div>
          <div>
            <h3>Grow your search traffic</h3>
            {can(session.user, "edit_others_posts") && <Link href="/admin/seo/">Open the SEO Analyzer</Link>}
            {can(session.user, "edit_others_posts") && <Link href="/admin/redirects/">Manage redirections</Link>}
            <Link href="/" target="_blank">View your site</Link>
          </div>
          <div>
            <h3>Customize your site</h3>
            {can(session.user, "manage_options") ? (
              <>
                <Link href="/admin/menus/">Manage menus</Link>
                <Link href="/admin/widgets/">Manage widgets</Link>
                <Link href="/admin/settings/">Site settings</Link>
              </>
            ) : (
              <Link href="/admin/profile/">Edit your profile</Link>
            )}
          </div>
        </div>
      </div>

      <div id="dashboard-widgets">
        <div>
          <div className="postbox">
            <div className="postbox-header">
              <h2 className="hndle">At a Glance</h2>
            </div>
            <div className="inside">
              <ul className="glance-list">
                {glance.map(([label, n, href, icon]) => (
                  <li key={label}>
                    <Link href={href}>
                      <Icon name={icon} />
                      {n} {n === 1 ? label : label === "Category" ? "Categories" : `${label}s`}
                    </Link>
                  </li>
                ))}
              </ul>
              {can(session.user, "list_users") && (
                <p style={{ marginBottom: 0 }}>
                  <Link href="/admin/users/">{userN.n} {userN.n === 1 ? "user" : "users"}</Link>
                  {settings.discourageSearch && <strong style={{ color: "#d63638" }}> · Search engines discouraged</strong>}
                </p>
              )}
            </div>
          </div>

          <div className="postbox">
            <div className="postbox-header">
              <h2 className="hndle">Activity</h2>
            </div>
            <div className="inside">
              <div className="activity-block">
                <h3>Recently Published</h3>
                <ul>
                  {recent.length === 0 && <li>No posts yet.</li>}
                  {recent.map((r) => (
                    <li key={r.id}>
                      <span>{r.publishedAt?.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}</span>
                      <Link href={`/admin/posts/${r.id}/`}>{r.title}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="postbox">
            <div className="postbox-header">
              <h2 className="hndle">Rank Math Overview</h2>
            </div>
            <div className="inside">
              <div className="rm-stat-grid">
                <div className="rm-stat">
                  <strong>{seoAvg.v ? Math.round(Number(seoAvg.v)) : "—"}</strong>
                  <span>Average SEO score</span>
                </div>
                <div className="rm-stat">
                  <strong>{b.good}</strong>
                  <span>Posts scoring 80+</span>
                </div>
                <div className="rm-stat">
                  <strong>{settings.seoMinScore}</strong>
                  <span>Minimum to publish ({settings.seoEnforcement === "block" ? "enforced" : settings.seoEnforcement === "warn" ? "warn only" : "off"})</span>
                </div>
              </div>
              <div className="rm-bar" aria-label="Score distribution">
                <span style={{ width: `${(b.good / totalBand) * 100}%`, background: "var(--rm-good)" }} />
                <span style={{ width: `${(b.ok / totalBand) * 100}%`, background: "var(--rm-ok)" }} />
                <span style={{ width: `${(b.bad / totalBand) * 100}%`, background: "var(--rm-bad)" }} />
                <span style={{ width: `${(b.none / totalBand) * 100}%`, background: "#c3c4c7" }} />
              </div>
              <p className="description">
                {b.good} good · {b.ok} need work · {b.bad} poor · {b.none} without a focus keyword
              </p>
              {below.length > 0 ? (
                <>
                  <h3 style={{ fontSize: 13, color: "#646970", fontWeight: 400 }}>Below the publishing threshold</h3>
                  <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                    {below.map((p) => (
                      <li key={p.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "4px 0" }}>
                        <Link href={`/admin/posts/${p.id}/#rank-math-metabox`}>{p.title}</Link>
                        <ScoreBadge score={p.score} />
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p>Every post meets the minimum SEO score. 🎉</p>
              )}
            </div>
          </div>

          <div className="postbox">
            <div className="postbox-header">
              <h2 className="hndle">Quick Draft</h2>
            </div>
            <div className="inside">
              <form action={quickDraft}>
                <p>
                  <label htmlFor="qd-title" style={{ display: "block", marginBottom: 4 }}>Title</label>
                  <input id="qd-title" name="title" type="text" style={{ width: "100%" }} autoComplete="off" />
                </p>
                <p>
                  <label htmlFor="qd-content" style={{ display: "block", marginBottom: 4 }}>Content</label>
                  <textarea id="qd-content" name="content" rows={3} style={{ width: "100%" }} placeholder="What's on your mind?" />
                </p>
                <button className="button button-primary">Save Draft</button>
              </form>
              {drafts.length > 0 && (
                <div className="activity-block" style={{ marginTop: 16, borderBottom: 0 }}>
                  <h3>Your Recent Drafts</h3>
                  <ul>
                    {drafts.map((d) => (
                      <li key={d.id} style={{ display: "block" }}>
                        <Link href={`/admin/posts/${d.id}/`}>{d.title}</Link> <span>{d.updatedAt.toLocaleDateString()}</span>
                        <div style={{ color: "#646970" }}>{d.body.slice(0, 90)}</div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
