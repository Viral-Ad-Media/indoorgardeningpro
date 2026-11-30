"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn } from "@/lib/auth-client";

export function SignInForm({ notice }: { notice?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const { error } = await signIn.email({
      email: String(form.get("email")),
      password: String(form.get("password")),
      rememberMe: form.get("rememberme") === "forever",
    });
    setPending(false);
    if (error) {
      setError(error.status === 401 || error.code === "INVALID_EMAIL_OR_PASSWORD" ? "The email address or password you entered is incorrect." : (error.message ?? "Sign in failed."));
      return;
    }
    router.push("/admin/");
    router.refresh();
  }

  return (
    <>
      {notice && !error && (
        <div className="notice notice-info" style={{ marginTop: 16 }}>
          <p>{notice}</p>
        </div>
      )}
      {error && (
        <div id="login_error" role="alert">
          <strong>Error:</strong> {error}{" "}
          <Link href="/sign-in/lost-password/">Lost your password?</Link>
        </div>
      )}
      <form id="loginform" onSubmit={onSubmit}>
        <p>
          <label htmlFor="user_login">Email Address</label>
          <input name="email" id="user_login" type="email" required autoComplete="username" />
        </p>
        <div>
          <label htmlFor="user_pass">Password</label>
          <input name="password" id="user_pass" type="password" required autoComplete="current-password" />
        </div>
        <p className="forgetmenot">
          <input name="rememberme" type="checkbox" id="rememberme" value="forever" defaultChecked />
          <label htmlFor="rememberme" style={{ display: "inline", fontSize: 13 }}>Remember Me</label>
        </p>
        <p className="submit">
          <button className="button button-primary button-large" disabled={pending}>
            {pending ? "Logging in…" : "Log In"}
          </button>
        </p>
      </form>
      <p id="nav">
        <Link href="/sign-in/lost-password/">Lost your password?</Link>
      </p>
    </>
  );
}
