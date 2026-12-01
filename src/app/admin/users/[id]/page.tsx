import { eq, ne } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/db";
import { posts, user } from "@/db/schema";
import { requireCap } from "@/lib/session";
import { Notice } from "../../_components/ui";
import { deleteUser, updateUser } from "../actions";
import { UserForm } from "../user-form";

export const metadata: Metadata = { title: "Edit User" };

export default async function EditUser({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ action?: string; updated?: string }> }) {
  const session = await requireCap("edit_users");
  const { id } = await params;
  const sp = await searchParams;
  if (id === session.user.id) redirect("/admin/profile/");
  const [u] = await db.select().from(user).where(eq(user.id, id));
  if (!u) notFound();

  if (sp.action === "delete") {
    const [others, owned] = await Promise.all([
      db.select({ id: user.id, name: user.name }).from(user).where(ne(user.id, id)),
      db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, id)),
    ]);
    return (
      <div className="wrap">
        <h1>Delete User</h1>
        <form action={deleteUser.bind(null, id)}>
          <p>You have specified this user for deletion: <strong>{u.name}</strong> ({u.email})</p>
          {owned.length > 0 && (
            <fieldset>
              <p><legend>What should be done with content owned by this user ({owned.length} items)?</legend></p>
              <p>
                <label>
                  Attribute all content to:{" "}
                  <select name="reassign_user" defaultValue={session.user.id}>
                    {others.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                    <option value="">Delete all content</option>
                  </select>
                </label>
              </p>
            </fieldset>
          )}
          <p className="submit">
            <button className="button button-primary">Confirm Deletion</button> <Link href="/admin/users/">Cancel</Link>
          </p>
        </form>
      </div>
    );
  }

  return (
    <div className="wrap">
      <h1 className="wp-heading-inline">Edit User {u.name}</h1>
      <Link href="/admin/users/new/" className="page-title-action">Add New User</Link>
      <hr className="wp-header-end" />
      {sp.updated && <Notice>User updated.</Notice>}
      <UserForm action={updateUser.bind(null, id)} user={u} canChangeRole />
    </div>
  );
}
