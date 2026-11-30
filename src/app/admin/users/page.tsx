import { and, count, eq, ilike, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { db } from "@/db";
import { posts, user } from "@/db/schema";
import { mailConfigured } from "@/lib/mail";
import { ROLES, roleOf } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { Notice, PageHeader, qs } from "../_components/ui";
import { sendPasswordReset } from "./actions";

export const metadata: Metadata = { title: "Users" };

const MESSAGES: Record<string, string> = {
  added: "New user created.",
  deleted: "User deleted.",
  reset: "Password reset link sent.",
};

export default async function UsersPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const session = await requireCap("list_users");
  const sp = await searchParams;
  const where = and(sp.role ? eq(user.role, sp.role) : undefined, sp.s ? or(ilike(user.name, `%${sp.s}%`), ilike(user.email, `%${sp.s}%`)) : undefined);
  const [rows, roleCounts] = await Promise.all([
    db
      .select({ id: user.id, name: user.name, email: user.email, role: user.role, n: sql<number>`(select count(*)::int from ${posts} where ${posts.authorId} = ${user.id})` })
      .from(user)
      .where(where)
      .orderBy(user.name),
    db.select({ role: user.role, n: count() }).from(user).groupBy(user.role),
  ]);
  const total = roleCounts.reduce((a, r) => a + r.n, 0);
  return (
    <div className="wrap">
      <PageHeader title="Users" action={{ href: "/admin/users/new/", label: "Add New User" }} />
      {sp.message && MESSAGES[sp.message] && (
        <Notice>{sp.message === "reset" && !mailConfigured() ? "Password reset link created. Email isn't set up yet (RESEND_API_KEY), so the link was written to the server log." : MESSAGES[sp.message]}</Notice>
      )}
      {sp.error === "self" && <Notice type="error">You can&apos;t delete the account you are logged in with.</Notice>}
      <ul className="subsubsub">
        <li>
          <Link href="/admin/users/" className={!sp.role ? "current" : ""}>All <span className="count">({total})</span></Link>
        </li>
        {roleCounts.map((r) => (
          <li key={r.role}>
            {" | "}
            <Link href={`/admin/users/?role=${r.role}`} className={sp.role === r.role ? "current" : ""}>
              {ROLES[roleOf(r)]} <span className="count">({r.n})</span>
            </Link>
          </li>
        ))}
      </ul>
      <form method="get" className="search-box">
        <input type="search" name="s" defaultValue={sp.s} aria-label="Search Users" />
        <button className="button">Search Users</button>
      </form>
      <div className="tablenav top">
        <div className="tablenav-pages">
          <span className="displaying-num">{rows.length} items</span>
        </div>
      </div>
      <table className="wp-list-table widefat fixed striped">
        <thead>
          <tr>
            <th className="column-name">Name</th>
            <th className="column-email">Email</th>
            <th className="column-role">Role</th>
            <th className="column-posts">Posts</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((u) => (
            <tr key={u.id}>
              <td className="column-name">
                <strong>
                  <Link href={u.id === session.user.id ? "/admin/profile/" : `/admin/users/${u.id}/`}>{u.name}</Link>
                </strong>
                <div className="row-actions">
                  <span className="edit">
                    <Link href={u.id === session.user.id ? "/admin/profile/" : `/admin/users/${u.id}/`}>Edit</Link>
                  </span>
                  {u.id !== session.user.id && (
                    <>
                      {" | "}
                      <span className="delete"><Link href={`/admin/users/${u.id}/?action=delete`}>Delete</Link></span>
                    </>
                  )}
                  {" | "}
                  <span>
                    <form action={sendPasswordReset.bind(null, u.id)} style={{ display: "inline" }}>
                      <button className="button-link">Send password reset</button>
                    </form>
                  </span>
                </div>
              </td>
              <td className="column-email"><a href={`mailto:${u.email}`}>{u.email}</a></td>
              <td className="column-role">{ROLES[roleOf(u)]}</td>
              <td className="column-posts">
                {u.n > 0 ? <Link href={qs("/admin/posts/", {}, { author: u.id })}>{u.n}</Link> : 0}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
