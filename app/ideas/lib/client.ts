"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { whenScrollIdle } from "../../motion/scroll-idle";

/*
 * Small client helpers shared by the three /ideas concepts.
 */

/**
 * The visitor's one-line problem. sessionStorage only: it never leaves this
 * browser (no request carries it), and it is gone when the tab closes. Shared
 * so the theatre can show what was typed on the machine or the sculpt page.
 */
const KEY = "n2s-ideas-problem";
const listeners = new Set<() => void>();
function readProblem(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
export function writeProblem(v: string) {
  try {
    sessionStorage.setItem(KEY, v.slice(0, 140));
  } catch {
    /* storage off: the text just isn't remembered */
  }
  listeners.forEach((l) => l());
}
export function useProblem(): string {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    readProblem,
    () => "",
  );
}

export type Theme = "dark" | "light";
function subscribeLook(cb: () => void) {
  const main = document.querySelector(".mo-bench");
  if (!main) return () => {};
  const mo = new MutationObserver(cb);
  mo.observe(main, { attributes: true, attributeFilter: ["data-look"] });
  return () => mo.disconnect();
}
const lookSnapshot = (): Theme =>
  document.querySelector<HTMLElement>(".mo-bench")?.dataset.look === "l2" ? "light" : "dark";
/** The kit's Dark / Light look (look-switch.tsx), as a 3D theme. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribeLook, lookSnapshot, () => "dark" as Theme);
}

export const prefersReduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = matchMedia("(prefers-reduced-motion: reduce)");
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    prefersReduced,
    () => false,
  );
}

/**
 * Lazy 3D gate (same rule as the kit's SculptureStage): true once the box
 * is within 1.5 viewports AND the page has stopped scrolling for a moment,
 * so three.js is neither in the first load nor parsed mid-scroll.
 */
export function useNearAndIdle<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancel = () => {};
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          io.disconnect();
          cancel = whenScrollIdle(() => setNear(true));
        }
      },
      { rootMargin: "150% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancel();
    };
  }, []);
  return [ref, near] as const;
}
