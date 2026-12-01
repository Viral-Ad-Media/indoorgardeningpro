import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { can, type Capability } from "./roles";

export async function getSession() {
  return auth.api.getSession({ headers: await headers() });
}

export type AdminSession = NonNullable<Awaited<ReturnType<typeof getSession>>> & {
  user: { role: string };
};

/**
 * Use at the top of every admin page and server action.
 * Signed-out visitors go to the sign-in page; signed-in users without the
 * capability get WordPress's "Sorry, you are not allowed" screen.
 */
export async function requireCap(cap: Capability = "read_admin"): Promise<AdminSession> {
  const session = await getSession();
  if (!session) redirect("/sign-in/");
  if (!can(session.user as { role?: string }, cap)) {
    if (!can(session.user as { role?: string }, "read_admin")) redirect("/");
    redirect("/admin/?denied=1");
  }
  return session as AdminSession;
}

/** Kept for existing callers: any staff member who can open the dashboard. */
export async function requireAdmin() {
  return requireCap("read_admin");
}
