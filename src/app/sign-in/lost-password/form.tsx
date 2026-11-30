"use client";
import Link from "next/link";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function LostPasswordForm() {
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <div className="notice notice-info" style={{ marginTop: 16 }}>
        <p>Please enter your email address. You will receive an email message with instructions on how to reset your password.</p>
      </div>
      {sent && (
        <div className="notice notice-success">
          <p>If that address belongs to an account, a password reset link is on its way. Check your email.</p>
        </div>
      )}
      {error && <div id="login_error" role="alert">{error}</div>}
      <form
        id="loginform"
        onSubmit={async (e) => {
          e.preventDefault();
          setPending(true);
          setError("");
          const email = String(new FormData(e.currentTarget).get("email"));
          const { error } = await authClient.requestPasswordReset({ email, redirectTo: "/sign-in/reset-password/" });
          setPending(false);
          if (error) setError(error.message ?? "Something went wrong. Please try again.");
          else setSent(true);
        }}
      >
        <p>
          <label htmlFor="user_login">Email Address</label>
          <input name="email" id="user_login" type="email" required autoComplete="username" />
        </p>
        <p className="submit">
          <button className="button button-primary button-large" disabled={pending}>Get New Password</button>
        </p>
      </form>
      <p id="nav">
        <Link href="/sign-in/">Log in</Link>
      </p>
    </>
  );
}
