"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MotionCursor } from "../../motion/cursor";

const LAYOUTS = [
  ["a", "A", "Linear-style: a still product figure"],
  ["b", "B", "Stripe Press-style: one project at a time"],
  ["c", "C", "Text-first list"],
] as const;
const STORE = "n2s-calm-cursor";

/**
 * The small switcher, bottom-right: layout A / B / C, and the K1 cursor
 * (off by default; the choice persists). Plain links and buttons, no motion.
 */
export function CalmSwitcher() {
  const path = usePathname();
  const [cursor, setCursor] = useState(false);
  useEffect(() => {
    try {
      // Restore the saved choice after hydration (SSR renders it off).
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of localStorage on mount
      setCursor(localStorage.getItem(STORE) === "on");
    } catch {
      /* storage off: stays off */
    }
  }, []);
  const toggle = () => {
    const next = !cursor;
    setCursor(next);
    try {
      localStorage.setItem(STORE, next ? "on" : "off");
    } catch {
      /* doesn't persist */
    }
  };

  return (
    <>
      <nav
        aria-label="Layouts"
        className="mo-switch fixed right-4 bottom-4 z-50 flex items-center gap-1 rounded-full px-2 py-1.5 font-mono text-[0.65rem] tracking-[0.15em] uppercase"
      >
        {LAYOUTS.map(([slug, label, title]) => (
          <Link
            key={slug}
            href={`/proto/calm/${slug}`}
            title={title}
            aria-current={path === `/proto/calm/${slug}` ? "page" : undefined}
            className="mo-switch-btn calm-tab rounded-full px-2.5 py-1"
          >
            {label}
          </Link>
        ))}
        <span aria-hidden="true" className="mx-1 h-3 w-px bg-current/25" />
        <button
          type="button"
          aria-pressed={cursor}
          onClick={toggle}
          className="mo-switch-btn rounded-full px-2.5 py-1"
        >
          Cursor
        </button>
      </nav>
      {cursor && <MotionCursor />}
    </>
  );
}
