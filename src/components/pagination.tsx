import Link from "next/link";

/**
 * `pathPages` links to /base/page/N/ instead of /base/?page=N. Pages cached with ISR (the topic
 * hubs) can't read the query string, so they paginate by path.
 */
export function Pagination({
  base,
  page,
  pages,
  query = "",
  pathPages = false,
}: {
  base: string;
  page: number;
  pages: number;
  query?: string;
  pathPages?: boolean;
}) {
  if (pages <= 1) return null;
  const href = (p: number) => {
    if (pathPages) return p > 1 ? `${base}page/${p}/` : base;
    const params = new URLSearchParams(query);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const step = "inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold transition";
  return (
    <nav aria-label="Pagination" className="mt-14 flex flex-wrap items-center justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={`${step} bg-white text-forest ring-1 ring-leaf-100 hover:ring-leaf-300`}>
          ← Newer
        </Link>
      ) : null}
      <ol className="flex items-center gap-1.5 rounded-full bg-white p-1.5 ring-1 ring-leaf-100">
        {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
          <li key={p}>
            <Link
              href={href(p)}
              aria-current={p === page ? "page" : undefined}
              className={`grid h-9 w-9 place-items-center rounded-full text-sm font-semibold transition ${
                p === page ? "bg-forest text-sun" : "text-forest hover:bg-leaf-50"
              }`}
            >
              {p}
            </Link>
          </li>
        ))}
      </ol>
      {page < pages ? (
        <Link href={href(page + 1)} rel="next" className={`${step} bg-forest text-white hover:bg-leaf-800`}>
          Older →
        </Link>
      ) : null}
    </nav>
  );
}
