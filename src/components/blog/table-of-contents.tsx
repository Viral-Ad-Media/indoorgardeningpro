"use client";
import { useEffect, useState } from "react";
import type { TocItem } from "@/lib/markdown";

/** Watches the article headings and returns the one currently being read. */
function useActiveHeading(ids: string[]) {
  const [active, setActive] = useState<string | null>(ids[0] ?? null);
  useEffect(() => {
    const els = ids.map((id) => document.getElementById(id)).filter((el): el is HTMLElement => !!el);
    if (!els.length) return;
    const onScroll = () => {
      const line = window.innerHeight * 0.3;
      let current = els[0].id;
      for (const el of els) {
        if (el.getBoundingClientRect().top - line <= 0) current = el.id;
        else break;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [ids]);
  return active;
}

function Items({ items, active, onPick }: { items: TocItem[]; active: string | null; onPick?: () => void }) {
  let n = 0;
  return (
    <ol className="space-y-0.5 text-sm">
      {items.map((t) => {
        const isH2 = t.depth === 2;
        if (isH2) n++;
        const on = t.id === active;
        return (
          <li key={t.id}>
            <a
              href={`#${t.id}`}
              onClick={onPick}
              aria-current={on ? "location" : undefined}
              className={[
                "group flex gap-3 rounded-xl py-1.5 pr-2 leading-snug transition",
                isH2 ? "pl-2" : "pl-10 text-[13px]",
                on ? "bg-leaf-50 font-semibold text-forest" : "text-stone hover:bg-white hover:text-forest",
              ].join(" ")}
            >
              {isH2 && (
                <span
                  className={`mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold transition ${
                    on ? "bg-forest text-sun" : "bg-leaf-100 text-leaf-700 group-hover:bg-leaf-200"
                  }`}
                >
                  {n}
                </span>
              )}
              <span>{t.text}</span>
            </a>
          </li>
        );
      })}
    </ol>
  );
}

export function TableOfContents({ items }: { items: TocItem[] }) {
  const ids = items.map((i) => i.id);
  const active = useActiveHeading(ids);
  const sections = items.filter((i) => i.depth === 2).length;
  const idx = items.findIndex((i) => i.id === active);
  const progress = items.length ? Math.round(((idx + 1) / items.length) * 100) : 0;

  return (
    <nav aria-label="Table of contents" className="rounded-[1.75rem] bg-paper p-5 ring-1 ring-leaf-100">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-forest">In this guide</p>
        <span className="text-xs text-stone">{sections} sections</span>
      </div>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-leaf-100">
        <div className="h-full rounded-full bg-leaf-500 transition-all duration-300" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-4 max-h-[60vh] overflow-y-auto pr-1">
        <Items items={items} active={active} />
      </div>
    </nav>
  );
}

export function MobileTableOfContents({ items }: { items: TocItem[] }) {
  const [open, setOpen] = useState(false);
  const active = useActiveHeading(items.map((i) => i.id));
  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="group rounded-[1.5rem] bg-paper ring-1 ring-leaf-100 [&_summary::-webkit-details-marker]:hidden"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4">
        <span className="text-xs font-bold uppercase tracking-[0.18em] text-forest">
          In this guide · {items.filter((i) => i.depth === 2).length} sections
        </span>
        <span aria-hidden className="grid h-7 w-7 place-items-center rounded-full bg-white text-forest ring-1 ring-leaf-100 transition group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="px-3 pb-4">
        <Items items={items} active={active} onPick={() => setOpen(false)} />
      </div>
    </details>
  );
}
