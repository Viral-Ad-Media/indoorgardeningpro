"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/lib/auth-client";
import { Icon, type IconName } from "./icons";

export type MenuItem = {
  href: string;
  label: string;
  icon: IconName;
  /** Path prefixes that make this menu current. */
  match: string[];
  badge?: number;
  sub?: { href: string; label: string; exact?: boolean }[];
};

export type ShellUser = { name: string; email: string; id: string; roleLabel: string };

function initials(name: string) {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function AdminShell({
  menu,
  user,
  siteTitle,
  canCreate,
  children,
}: {
  menu: (MenuItem | "separator")[];
  user: ShellUser;
  siteTitle: string;
  canCreate: { post: boolean; page: boolean; media: boolean; user: boolean };
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [folded, setFolded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setFolded(localStorage.getItem("wp-admin-folded") === "1");
    } catch {}
  }, []);
  useEffect(() => setOpen(false), [pathname]);

  function toggleFold() {
    setFolded((f) => {
      try {
        localStorage.setItem("wp-admin-folded", f ? "0" : "1");
      } catch {}
      return !f;
    });
  }

  const current = menu.find(
    (m) => m !== "separator" && m.match.some((p) => (p === "/admin/" ? pathname === p : pathname.startsWith(p))),
  ) as MenuItem | undefined;

  return (
    <div className={`wp-admin${folded ? " folded" : ""}${open ? " menu-open" : ""}`}>
      <div id="wpadminbar" role="navigation" aria-label="Toolbar">
        <ul>
          <li className="menu-toggle">
            <button type="button" className="ab-item" style={{ background: "none", border: 0, cursor: "pointer" }} onClick={() => setOpen((o) => !o)} aria-label="Menu">
              <Icon name="menu" />
            </button>
          </li>
          <li className="menupop">
            <Link className="ab-item" href="/" target="_blank">
              <Icon name="home" />
              <span className="ab-label">{siteTitle}</span>
            </Link>
            <div className="ab-sub-wrapper">
              <ul>
                <li><Link className="ab-item" href="/" target="_blank">Visit Site</Link></li>
              </ul>
            </div>
          </li>
          {(canCreate.post || canCreate.media) && (
            <li className="menupop">
              <Link className="ab-item" href="/admin/posts/new/">
                <Icon name="plus" />
                <span className="ab-label">New</span>
              </Link>
              <div className="ab-sub-wrapper">
                <ul>
                  {canCreate.post && <li><Link className="ab-item" href="/admin/posts/new/">Post</Link></li>}
                  {canCreate.media && <li><Link className="ab-item" href="/admin/media/new/">Media</Link></li>}
                  {canCreate.page && <li><Link className="ab-item" href="/admin/pages/new/">Page</Link></li>}
                  {canCreate.page && <li><Link className="ab-item" href="/admin/products/new/">Affiliate Product</Link></li>}
                  {canCreate.user && <li><Link className="ab-item" href="/admin/users/new/">User</Link></li>}
                </ul>
              </div>
            </li>
          )}
        </ul>
        <ul>
          <li className="menupop right">
            <Link className="ab-item" href="/admin/profile/">
              <span className="ab-label">Howdy, {user.name}</span>
              <span className="avatar">{initials(user.name)}</span>
            </Link>
            <div className="ab-sub-wrapper">
              <div className="user-info">
                <span className="avatar">{initials(user.name)}</span>
                <div>
                  <span>{user.name}</span>
                  <span style={{ color: "#c3c4c7" }}>{user.roleLabel}</span>
                </div>
              </div>
              <ul>
                <li><Link className="ab-item" href="/admin/profile/">Edit Profile</Link></li>
                <li>
                  <button
                    type="button"
                    className="ab-item"
                    onClick={async () => {
                      await signOut();
                      router.push("/sign-in/?loggedout=true");
                      router.refresh();
                    }}
                  >
                    Log Out
                  </button>
                </li>
              </ul>
            </div>
          </li>
        </ul>
      </div>

      <div id="adminmenuback" />
      <div id="adminmenuwrap">
        <ul id="adminmenu" role="navigation" aria-label="Main menu">
          {menu.map((m, i) =>
            m === "separator" ? (
              <li key={`sep${i}`} className="wp-menu-separator" aria-hidden="true" />
            ) : (
              <li key={m.href} className={m === current ? "current" : ""}>
                <Link href={m.href} className="menu-top" aria-current={m === current ? "page" : undefined}>
                  <Icon name={m.icon} />
                  <span className="wp-menu-name">
                    {m.label}
                    {!!m.badge && <span className="awaiting-mod">{m.badge}</span>}
                  </span>
                </Link>
                {m.sub && m.sub.length > 0 && (
                  <ul className="wp-submenu">
                    {m.sub.map((s) => {
                      const active = s.exact ? pathname === s.href : pathname === s.href || (s.href !== m.href && pathname.startsWith(s.href));
                      return (
                        <li key={s.href} className={active ? "current" : ""}>
                          <Link href={s.href}>{s.label}</Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            ),
          )}
          <li>
            <button type="button" id="collapse-button" onClick={toggleFold} aria-expanded={!folded}>
              <Icon name="collapse" />
              <span className="collapse-label">Collapse Menu</span>
            </button>
          </li>
        </ul>
      </div>

      <div id="wpcontent">
        <div id="wpbody" role="main">
          <div id="wpbody-content">{children}</div>
        </div>
      </div>
    </div>
  );
}
