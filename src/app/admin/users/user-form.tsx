"use client";
import { useActionState } from "react";
import { ROLES } from "@/lib/roles";
import type { UserFormState } from "./actions";

const ROLE_HELP: Record<string, string> = {
  admin: "Full access, including users, settings and tools.",
  editor: "Publishes and manages everyone's posts, pages, products and media.",
  author: "Publishes and manages their own posts and uploads.",
  contributor: "Writes their own posts but can't publish; posts go to Pending Review.",
  user: "Subscriber: can sign in but can't open the admin.",
};

export function UserForm({
  action,
  user,
  canChangeRole,
  isNew,
}: {
  action: (prev: UserFormState, fd: FormData) => Promise<UserFormState>;
  user?: { name: string; email: string; role: string };
  canChangeRole: boolean;
  isNew?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      {state?.error && (
        <div className="notice notice-error" role="alert">
          <p><strong>Error:</strong> {state.error}</p>
        </div>
      )}
      <table className="form-table" role="presentation">
        <tbody>
          <tr>
            <th scope="row"><label htmlFor="email">Email <span className="required">(required)</span></label></th>
            <td><input name="email" id="email" type="email" className="regular-text" defaultValue={user?.email} required autoComplete="off" /></td>
          </tr>
          <tr>
            <th scope="row"><label htmlFor="name">Display name <span className="required">(required)</span></label></th>
            <td><input name="name" id="name" type="text" className="regular-text" defaultValue={user?.name} required /></td>
          </tr>
          <tr>
            <th scope="row"><label htmlFor="password">{isNew ? "Password" : "New Password"}</label></th>
            <td>
              <input name="password" id="password" type="password" className="regular-text" required={isNew} minLength={10} autoComplete="new-password" />
              {!isNew && (
                <>
                  <br />
                  <input name="password2" type="password" className="regular-text" style={{ marginTop: 6 }} minLength={10} autoComplete="new-password" aria-label="Repeat new password" placeholder="Repeat new password" />
                </>
              )}
              <p className="description">At least 10 characters. {isNew ? "" : "Leave empty to keep the current password."}</p>
            </td>
          </tr>
          {canChangeRole && (
            <tr>
              <th scope="row"><label htmlFor="role">Role</label></th>
              <td>
                <select name="role" id="role" defaultValue={user?.role ?? "author"}>
                  {Object.entries(ROLES).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
                <ul className="description" style={{ margin: "8px 0 0", paddingLeft: 18, listStyle: "disc" }}>
                  {Object.entries(ROLES).map(([k, v]) => (
                    <li key={k}><strong>{v}:</strong> {ROLE_HELP[k]}</li>
                  ))}
                </ul>
              </td>
            </tr>
          )}
        </tbody>
      </table>
      <p className="submit">
        <button className="button button-primary" disabled={pending}>{isNew ? "Add New User" : "Update User"}</button>
      </p>
    </form>
  );
}
