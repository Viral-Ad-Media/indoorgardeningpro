"use client";
import { useEffect, useState } from "react";

/** Thin bar at the very top of the window that fills as the reader moves through the article. */
export function ReadingProgress({ target }: { target: string }) {
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const el = document.getElementById(target);
    if (!el) return;
    const onScroll = () => {
      const r = el.getBoundingClientRect();
      const total = r.height - window.innerHeight;
      setPct(total <= 0 ? 100 : Math.min(100, Math.max(0, (-r.top / total) * 100)));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [target]);
  return (
    <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-1 bg-transparent">
      <div className="h-full origin-left bg-gradient-to-r from-leaf-500 to-sun" style={{ transform: `scaleX(${pct / 100})` }} />
    </div>
  );
}
