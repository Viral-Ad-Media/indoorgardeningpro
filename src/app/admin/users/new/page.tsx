import type { Metadata } from "next";
import { requireCap } from "@/lib/session";
import { createUser } from "../actions";
import { UserForm } from "../user-form";

export const metadata: Metadata = { title: "Add New User" };

export default async function NewUser() {
  await requireCap("edit_users");
  return (
    <div className="wrap">
      <h1>Add New User</h1>
      <p>Create a brand new user and add them to this site.</p>
      <UserForm action={createUser} canChangeRole isNew />
    </div>
  );
}
