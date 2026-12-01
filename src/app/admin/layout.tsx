import type { Metadata } from "next";
import { count, eq } from "drizzle-orm";
import { db } from "@/db";
import { posts } from "@/db/schema";
import { can, ROLES, roleOf } from "@/lib/roles";
import { requireCap } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { AdminShell, type MenuItem } from "./_components/admin-shell";
import "./admin.css";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s ‹ Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireCap("read_admin");
  const u = session.user;
  const [settings, [pending]] = await Promise.all([
    getSettings(),
    db.select({ n: count() }).from(posts).where(eq(posts.status, "pending")),
  ]);

  const menu: (MenuItem | "separator")[] = [
    { href: "/admin/", label: "Dashboard", icon: "dashboard", match: ["/admin/"], sub: [{ href: "/admin/", label: "Home", exact: true }] },
    "separator",
    {
      href: "/admin/posts/",
      label: "Posts",
      icon: "posts",
      match: ["/admin/posts/", "/admin/categories/", "/admin/tags/"],
      badge: can(u, "edit_others_posts") ? pending.n : 0,
      sub: [
        { href: "/admin/posts/", label: "All Posts", exact: true },
        { href: "/admin/posts/new/", label: "Add New Post" },
        ...(can(u, "manage_categories")
          ? [
              { href: "/admin/categories/", label: "Categories" },
              { href: "/admin/tags/", label: "Tags" },
            ]
          : []),
      ],
    },
  ];
  if (can(u, "upload_files")) {
    menu.push({
      href: "/admin/media/",
      label: "Media",
      icon: "media",
      match: ["/admin/media/"],
      sub: [
        { href: "/admin/media/", label: "Library", exact: true },
        { href: "/admin/media/new/", label: "Add New Media File" },
      ],
    });
  }
  if (can(u, "edit_pages")) {
    menu.push(
      {
        href: "/admin/pages/",
        label: "Pages",
        icon: "pages",
        match: ["/admin/pages/"],
        sub: [
          { href: "/admin/pages/", label: "All Pages", exact: true },
          { href: "/admin/pages/new/", label: "Add New Page" },
        ],
      },
      {
        href: "/admin/products/",
        label: "Affiliate Products",
        icon: "products",
        match: ["/admin/products/"],
        sub: [
          { href: "/admin/products/", label: "All Products", exact: true },
          { href: "/admin/products/new/", label: "Add New Product" },
        ],
      },
    );
  }
  menu.push("separator");
  if (can(u, "manage_options")) {
    menu.push({
      href: "/admin/menus/",
      label: "Appearance",
      icon: "appearance",
      match: ["/admin/menus/", "/admin/widgets/"],
      sub: [
        { href: "/admin/menus/", label: "Menus" },
        { href: "/admin/widgets/", label: "Widgets" },
      ],
    });
  }
  menu.push({
    href: can(u, "list_users") ? "/admin/users/" : "/admin/profile/",
    label: can(u, "list_users") ? "Users" : "Profile",
    icon: "users",
    match: ["/admin/users/", "/admin/profile/"],
    sub: can(u, "list_users")
      ? [
          { href: "/admin/users/", label: "All Users", exact: true },
          { href: "/admin/users/new/", label: "Add New User" },
          { href: "/admin/profile/", label: "Profile" },
        ]
      : [{ href: "/admin/profile/", label: "Profile" }],
  });
  if (can(u, "manage_options")) {
    menu.push(
      {
        href: "/admin/import/",
        label: "Tools",
        icon: "tools",
        match: ["/admin/import/", "/admin/export/"],
        sub: [
          { href: "/admin/import/", label: "Import" },
          { href: "/admin/export/", label: "Export" },
        ],
      },
      {
        href: "/admin/settings/",
        label: "Settings",
        icon: "settings",
        match: ["/admin/settings/"],
        sub: [
          { href: "/admin/settings/", label: "General", exact: true },
          { href: "/admin/settings/reading/", label: "Reading" },
          { href: "/admin/settings/permalinks/", label: "Permalinks" },
        ],
      },
    );
  }
  if (can(u, "edit_others_posts")) {
    menu.push({
      href: "/admin/seo/",
      label: "Rank Math SEO",
      icon: "seo",
      match: ["/admin/seo/", "/admin/redirects/"],
      sub: [
        { href: "/admin/seo/", label: "SEO Analyzer", exact: true },
        { href: "/admin/redirects/", label: "Redirections" },
        ...(can(u, "manage_options") ? [{ href: "/admin/seo/settings/", label: "General Settings" }] : []),
      ],
    });
  }

  return (
    <AdminShell
      menu={menu}
      siteTitle={settings.siteTitle}
      user={{ id: u.id, name: u.name, email: u.email, roleLabel: ROLES[roleOf(u)] }}
      canCreate={{
        post: can(u, "edit_posts"),
        page: can(u, "edit_pages"),
        media: can(u, "upload_files"),
        user: can(u, "edit_users"),
      }}
    >
      {children}
    </AdminShell>
  );
}
