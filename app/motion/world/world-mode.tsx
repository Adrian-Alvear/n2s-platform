"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Project } from "../projects";
import type { WorldStop } from "./stops";

/**
 * The World mode switch (prototype). Off by default, remembered in
 * localStorage. Off: the page is the plain site and nothing else loads.
 * On: the world (./app.tsx) is fetched and opens over the page at the place
 * matching where you were; Esc or Exit closes it and puts you back on the
 * page at the place the robot reached. Without WebGL it falls back to a
 * small 2D badge with the same tour text.
 */
const WorldApp = dynamic(() => import("./app"), { ssr: false, loading: () => null });

const KEY = "n2s-world";
const EVENT = "n2s-world-change";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}
function readOn() {
  try {
    return window.localStorage.getItem(KEY) === "on";
  } catch {
    return false;
  }
}
function writeOn(on: boolean) {
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    /* private mode: still works for this page view */
  }
  window.dispatchEvent(new Event(EVENT));
}
function useMedia(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
let webglCache: boolean | undefined;
function hasWebGL() {
  if (webglCache === undefined) {
    try {
      const c = document.createElement("canvas");
      webglCache = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}
const noop = () => () => {};

/** The stop for whatever is in the middle of the viewport right now. */
function stopInView(stops: WorldStop[]) {
  const mid = window.innerHeight / 2;
  const hit = (id: string) => {
    const r = document.getElementById(id)?.getBoundingClientRect();
    return !!r && r.top <= mid && r.bottom >= mid;
  };
  const p = stops.findIndex((s) => s.place === "project" && hit(s.sectionId));
  if (p >= 0) return p;
  const i = stops.findIndex((s) => s.place !== "project" && hit(s.sectionId));
  return i >= 0 ? i : 0;
}

export function WorldMode({ stops, projects, email }: { stops: WorldStop[]; projects: Project[]; email: string }) {
  const [mem, setMem] = useState<boolean | null>(null);
  const stored = useSyncExternalStore(subscribe, readOn, () => false);
  const on = mem ?? stored;
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 640px)");
  const webgl = useSyncExternalStore(noop, hasWebGL, () => false);
  // Where the world opens: the stop in view when it was switched on.
  const [entry, setEntry] = useState<number | null>(null);
  const [badge, setBadge] = useState(0);

  const setOn = useCallback((v: boolean) => {
    setMem(v);
    writeOn(v);
  }, []);

  const startIndex = entry ?? 0;
  const show3D = on && webgl;

  // Lock the page under the world while it is open.
  useEffect(() => {
    if (!show3D) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [show3D]);

  // Esc closes the 2D fallback too (the 3D world handles its own Esc).
  useEffect(() => {
    if (!on || show3D) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOn(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, show3D, setOn]);

  const exit = useCallback(
    (i: number) => {
      setOn(false);
      setEntry(null);
      const s = stops[i];
      if (!s) return;
      // Back on the page at the place the robot reached; instant, no scroll animation.
      requestAnimationFrame(() =>
        document.getElementById(s.sectionId)?.scrollIntoView({ block: s.place === "project" ? "center" : "start" }),
      );
    },
    [setOn, stops],
  );

  const toggle = () => {
    if (on) return setOn(false);
    setEntry(stopInView(stops));
    setOn(true);
  };

  const go2D = (i: number) => {
    const n = (i + stops.length) % stops.length;
    setBadge(n);
    const s = stops[n]!;
    document
      .getElementById(s.sectionId)
      ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: s.place === "project" ? "center" : "start" });
  };
  const b = stops[badge]!;

  return (
    <>
      <button type="button" className="wd-toggle mo-switch font-mono" aria-pressed={on} onClick={toggle}>
        World mode: {on ? "on" : "off"}
      </button>
      {show3D && (
        <WorldApp
          stops={stops}
          projects={projects}
          initialIndex={startIndex}
          reduced={reduced}
          light={phone}
          email={email}
          onExit={exit}
        />
      )}
      {on && !webgl && (
        <aside className="wd-badge" aria-live="polite" aria-label="Guide">
          <p className="wd-bubble-head font-mono">
            {String(badge + 1).padStart(2, "0")} / {String(stops.length).padStart(2, "0")} · {b.sign}
          </p>
          <p className="wd-bubble-title">{b.title}</p>
          <p className="wd-bubble-line">{b.line}</p>
          <div className="wd-bubble-nav font-mono">
            <button type="button" onClick={() => go2D(badge - 1)} disabled={badge === 0}>
              ← Back
            </button>
            <button type="button" onClick={() => go2D(badge + 1)}>
              Next →
            </button>
            <button type="button" onClick={() => setOn(false)} aria-label="Close (Esc)">
              ×
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
