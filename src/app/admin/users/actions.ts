"use server";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { account, posts, session as sessionTable, user } from "@/db/schema";
import { auth } from "@/lib/auth";
import { can, ROLES } from "@/lib/roles";
import { requireCap } from "@/lib/session";

const Role = z.enum(Object.keys(ROLES) as [keyof typeof ROLES, ...(keyof typeof ROLES)[]]);

async function setPassword(userId: string, password: string) {
  const hash = await hashPassword(password);
  const [cred] = await db
    .select()
    .from(account)
    .where(and(eq(account.userId, userId), eq(account.providerId, "credential")));
  if (cred) await db.update(account).set({ password: hash, updatedAt: new Date() }).where(eq(account.id, cred.id));
  else await db.insert(account).values({ id: randomUUID(), accountId: userId, providerId: "credential", userId, password: hash });
}

export type UserFormState = { error?: string } | undefined;

export async function createUser(_prev: UserFormState, formData: FormData): Promise<UserFormState> {
  await requireCap("edit_users");
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
      name: z.string().trim().min(1, "Please enter a name.").max(100),
      password: z.string().min(10, "The password must be at least 10 characters."),
      role: Role,
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, v.email));
  if (exists) return { error: "This email address is already registered." };
  const id = randomUUID();
  await db.insert(user).values({ id, email: v.email, name: v.name, role: v.role, emailVerified: true });
  await setPassword(id, v.password);
  revalidatePath("/admin/users/");
  redirect("/admin/users/?message=added");
}

export async function updateUser(id: string, _prev: UserFormState, formData: FormData): Promise<UserFormState> {
  const session = await requireCap("read_admin");
  const self = session.user.id === id;
  if (!self && !can(session.user, "edit_users")) return { error: "Sorry, you are not allowed to edit this user." };
  const parsed = z
    .object({
      email: z.string().trim().toLowerCase().email("Please enter a valid email address."),
      name: z.string().trim().min(1, "Please enter a name.").max(100),
      password: z.string().optional(),
      password2: z.string().optional(),
      role: Role.optional(),
    })
    .safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const v = parsed.data;
  const [clash] = await db.select({ id: user.id }).from(user).where(eq(user.email, v.email));
  if (clash && clash.id !== id) return { error: "This email address is already used by another user." };
  const set: Partial<typeof user.$inferInsert> = { name: v.name, email: v.email, updatedAt: new Date() };
  if (v.role && can(session.user, "edit_users") && !self) set.role = v.role;
  await db.update(user).set(set).where(eq(user.id, id));
  if (v.password) {
    if (v.password.length < 10) return { error: "The password must be at least 10 characters." };
    if (v.password !== v.password2) return { error: "The passwords do not match." };
    await setPassword(id, v.password);
    if (!self) await db.delete(sessionTable).where(eq(sessionTable.userId, id));
  }
  revalidatePath("/admin/", "layout");
  redirect(self ? "/admin/profile/?updated=1" : `/admin/users/${id}/?updated=1`);
}

export async function deleteUser(id: string, formData: FormData) {
  const session = await requireCap("edit_users");
  if (id === session.user.id) redirect("/admin/users/?error=self");
  const reassign = String(formData.get("reassign_user") ?? "");
  if (reassign) await db.update(posts).set({ authorId: reassign }).where(eq(posts.authorId, id));
  else await db.delete(posts).where(eq(posts.authorId, id));
  await db.delete(user).where(eq(user.id, id));
  revalidatePath("/admin/", "layout");
  redirect("/admin/users/?message=deleted");
}

/** "Send password reset" row action. */
export async function sendPasswordReset(id: string) {
  await requireCap("edit_users");
  const [u] = await db.select({ email: user.email }).from(user).where(eq(user.id, id));
  if (u) {
    await auth.api.requestPasswordReset({ body: { email: u.email, redirectTo: "/sign-in/reset-password/" }, headers: await headers() });
  }
  redirect(`/admin/users/?message=reset`);
}
