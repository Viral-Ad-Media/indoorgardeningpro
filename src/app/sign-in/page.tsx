import type { Metadata } from "next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Log In", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ loggedout?: string; reset?: string }> }) {
  const sp = await searchParams;
  return <SignInForm notice={sp.loggedout ? "You are now logged out." : sp.reset ? "Your password has been reset. You can log in now." : undefined} />;
}
