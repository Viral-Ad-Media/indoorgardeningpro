import type { Metadata } from "next";
import { ResetPasswordForm } from "./form";

export const metadata: Metadata = { title: "Reset Password", robots: { index: false } };

export default async function ResetPassword({ searchParams }: { searchParams: Promise<{ token?: string; error?: string }> }) {
  const { token, error } = await searchParams;
  return <ResetPasswordForm token={token ?? ""} invalid={!!error || !token} />;
}
