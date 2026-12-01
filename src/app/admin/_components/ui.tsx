import Link from "next/link";
import { scoreBand } from "@/lib/seo/analyze";

export function ScoreBadge({ score, href, title }: { score: number | null | undefined; href?: string; title?: string }) {
  const band = scoreBand(score);
  const content = (
    <>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M2 17h16v1H2v-1zm1-1V9h3v7H3zm5 0V5h3v11H8zm5 0V2h3v14h-3z" />
      </svg>
      {score === null || score === undefined ? "N/A" : `${score} / 100`}
    </>
  );
  const cls = `rank-math-score ${band}`;
  return href ? (
    <Link href={href} className={cls} title={title}>{content}</Link>
  ) : (
    <span className={cls} title={title}>{content}</span>
  );
}

export function Notice({
  type = "success",
  children,
}: {
  type?: "success" | "error" | "warning" | "info";
  children: React.ReactNode;
}) {
  return (
    <div className={`notice notice-${type}`} role={type === "error" ? "alert" : "status"}>
      {typeof children === "string" ? <p>{children}</p> : children}
    </div>
  );
}

export function PageHeader({ title, action }: { title: string; action?: { href: string; label: string } }) {
  return (
    <>
      <h1 className="wp-heading-inline">{title}</h1>
      {action && (
        <Link href={action.href} className="page-title-action">
          {action.label}
        </Link>
      )}
      <hr className="wp-header-end" />
    </>
  );
}

/** tablenav-pages: "N items « ‹ [1] of 3 › »" */
export function TablePages({
  total,
  page,
  pages,
  href,
  noun = "item",
}: {
  total: number;
  page: number;
  pages: number;
  href: (page: number) => string;
  noun?: string;
}) {
  const nav = (p: number, label: string, text: string, disabled: boolean) =>
    disabled ? (
      <span className="tablenav-pages-navspan" aria-hidden="true">{text}</span>
    ) : (
      <Link className="button" href={href(p)}>
        <span className="screen-reader-text">{label}</span>
        <span aria-hidden="true">{text}</span>
      </Link>
    );
  return (
    <div className="tablenav-pages">
      <span className="displaying-num">
        {total} {total === 1 ? noun : `${noun}s`}
      </span>
      {pages > 1 && (
        <>
          {nav(1, "First page", "«", page <= 1)}
          {nav(page - 1, "Previous page", "‹", page <= 1)}
          <span className="paging-input">
            {page} of {pages}
          </span>
          {nav(page + 1, "Next page", "›", page >= pages)}
          {nav(pages, "Last page", "»", page >= pages)}
        </>
      )}
    </div>
  );
}

export function wpDate(d: Date | null | undefined) {
  if (!d) return "—";
  const date = d.toLocaleDateString("en-US", { year: "numeric", month: "2-digit", day: "2-digit" });
  const [m, day, y] = date.split("/");
  const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }).toLowerCase();
  return `${y}/${m}/${day} at ${time}`;
}

/** Builds list-table URLs that keep the current filters. */
export function qs(base: string, params: Record<string, string | undefined>, change: Record<string, string | number | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...params, ...change })) {
    if (v !== undefined && v !== "" && v !== null) p.set(k, String(v));
  }
  const s = p.toString();
  return s ? `${base}?${s}` : base;
}
