"use client";

import { useEffect } from "react";

/**
 * Dark / Light toggle for /motion. It only sets data-look on the bench's
 * <main>; motion.css does the rest, and only for this page. The choice
 * persists in localStorage when it can.
 *
 * Round 3 verdict (Adrian): L1 "dark studio" and L2 "off-white editorial"
 * are kept as a dark/light pair, with F1 (Inter Tight) as the headline font.
 * L3 (bold acid-lime accent) and F2 (Instrument Serif headlines) were dropped.
 */
const LOOKS = [
  { id: "l1", label: "Dark", title: "L1 — dark studio" },
  { id: "l2", label: "Light", title: "L2 — off-white editorial" },
] as const;
type Key = "look";
const STORE = { look: "n2s-motion-look" };

function apply(key: Key, value: string) {
  const main = document.querySelector<HTMLElement>(".mo-bench");
  if (!main) return;
  main.dataset[key] = value;
  document.querySelectorAll<HTMLButtonElement>(`[data-switch="${key}"]`).forEach((b) => {
    b.setAttribute("aria-pressed", String(b.value === value));
  });
}

function choose(key: Key, value: string) {
  apply(key, value);
  try {
    localStorage.setItem(STORE[key], value);
  } catch {
    /* private mode or storage off: the choice just doesn't persist */
  }
}

export function LookSwitch() {
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORE.look);
      if (saved && LOOKS.some((o) => o.id === saved)) apply("look", saved);
    } catch {
      /* ignore */
    }
  }, []);

  const group = (key: Key, options: typeof LOOKS, label: string, initial: string) => (
    <div role="group" aria-label={label} className="flex gap-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          value={o.id}
          data-switch={key}
          title={o.title}
          aria-pressed={o.id === initial}
          onClick={() => choose(key, o.id)}
          className="mo-switch-btn rounded-full px-3 py-1.5"
        >
          {o.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="mo-switch fixed top-4 right-4 z-50 flex items-center gap-3 rounded-full px-3 py-2 font-mono text-xs tracking-[0.15em] uppercase">
      {group("look", LOOKS, "Theme", "l1")}
    </div>
  );
}
