import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { db } from "@/db";
import { user } from "@/db/schema";
import { ROLES, roleOf } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { Notice } from "../_components/ui";
import { updateUser } from "../users/actions";
import { UserForm } from "../users/user-form";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile({ searchParams }: { searchParams: Promise<{ updated?: string }> }) {
  const session = await requireCap("read_admin");
  const [u] = await db.select().from(user).where(eq(user.id, session.user.id));
  return (
    <div className="wrap">
      <h1>Profile</h1>
      {(await searchParams).updated && <Notice>Profile updated.</Notice>}
      <p className="description">Role: {ROLES[roleOf(u)]}</p>
      <UserForm action={updateUser.bind(null, u.id)} user={u} canChangeRole={false} />
    </div>
  );
}
