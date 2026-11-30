"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm({ token, invalid }: { token: string; invalid: boolean }) {
  const router = useRouter();
  const [error, setError] = useState(invalid ? "Your password reset link appears to be invalid or has expired. Please request a new link below." : "");
  const [pending, setPending] = useState(false);
  return (
    <>
      {error && (
        <div id="login_error" role="alert">
          {error} <Link href="/sign-in/lost-password/">Request a new link</Link>
        </div>
      )}
      {!invalid && (
        <form
          id="loginform"
          onSubmit={async (e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const pass = String(fd.get("pass1"));
            if (pass !== String(fd.get("pass2"))) return setError("The passwords do not match.");
            if (pass.length < 10) return setError("Use at least 10 characters.");
            setPending(true);
            const { error } = await authClient.resetPassword({ newPassword: pass, token });
            setPending(false);
            if (error) setError(error.message ?? "Could not reset the password.");
            else router.push("/sign-in/?reset=1");
          }}
        >
          <p className="description" style={{ marginTop: 0 }}>Enter your new password below.</p>
          <p>
            <label htmlFor="pass1">New password</label>
            <input name="pass1" id="pass1" type="password" required minLength={10} autoComplete="new-password" />
          </p>
          <p>
            <label htmlFor="pass2">Confirm new password</label>
            <input name="pass2" id="pass2" type="password" required minLength={10} autoComplete="new-password" />
          </p>
          <p className="submit">
            <button className="button button-primary button-large" disabled={pending}>Save Password</button>
          </p>
        </form>
      )}
      <p id="nav">
        <Link href="/sign-in/">Log in</Link>
      </p>
    </>
  );
}
