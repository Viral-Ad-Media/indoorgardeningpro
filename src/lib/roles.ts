/** WordPress-style roles and the capabilities the admin checks. */
export const ROLES = {
  admin: "Administrator",
  editor: "Editor",
  author: "Author",
  contributor: "Contributor",
  user: "Subscriber",
} as const;

export type Role = keyof typeof ROLES;

export type Capability =
  | "read_admin" // can open /admin/
  | "edit_posts" // write own posts (drafts)
  | "publish_posts" // publish own posts
  | "edit_others_posts"
  | "edit_pages"
  | "upload_files"
  | "manage_categories"
  | "list_users"
  | "edit_users"
  | "manage_options";

const CAPS: Record<Role, Capability[]> = {
  admin: [
    "read_admin", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files",
    "manage_categories", "list_users", "edit_users", "manage_options",
  ],
  editor: ["read_admin", "edit_posts", "publish_posts", "edit_others_posts", "edit_pages", "upload_files", "manage_categories"],
  author: ["read_admin", "edit_posts", "publish_posts", "upload_files"],
  contributor: ["read_admin", "edit_posts"],
  user: [],
};

export function roleOf(user: { role?: string | null } | null | undefined): Role {
  const r = user?.role ?? "user";
  return (r in ROLES ? r : "user") as Role;
}

export function can(user: { role?: string | null } | null | undefined, cap: Capability) {
  return CAPS[roleOf(user)].includes(cap);
}
