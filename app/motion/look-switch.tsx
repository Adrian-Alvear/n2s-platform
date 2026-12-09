"use client";

import { useEffect } from "react";

/**
 * Look and headline-font toggles for /motion (round 3). They only set
 * data-look / data-font on the bench's <main>; motion.css does the rest, and
 * only for this page. The choice persists in localStorage when it can.
 */
const LOOKS = [
  { id: "l1", label: "L1", title: "Dark studio" },
  { id: "l2", label: "L2", title: "Off-white editorial" },
  { id: "l3", label: "L3", title: "Bold accent" },
] as const;
const FONTS = [
  { id: "f1", label: "F1", title: "Grotesk (Inter Tight)" },
  { id: "f2", label: "F2", title: "Serif (Instrument Serif)" },
] as const;
type Key = "look" | "font";
const STORE = { look: "n2s-motion-look", font: "n2s-motion-font" };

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
    for (const key of ["look", "font"] as const) {
      try {
        const saved = localStorage.getItem(STORE[key]);
        const valid = (key === "look" ? LOOKS : FONTS).some((o) => o.id === saved);
        if (saved && valid) apply(key, saved);
      } catch {
        /* ignore */
      }
    }
  }, []);

  const group = (key: Key, options: typeof LOOKS | typeof FONTS, label: string, initial: string) => (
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
      {group("look", LOOKS, "Look", "l1")}
      <span aria-hidden="true" className="mo-switch-sep h-4 w-px" />
      {group("font", FONTS, "Headline font", "f1")}
    </div>
  );
}
