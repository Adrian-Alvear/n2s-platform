"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Stop } from "./tour";

/**
 * The guide's controller (prototype). Owns the on/off switch, the current
 * stop, scroll sync, Esc and the speech bubble. The 3D world is a separate
 * chunk that is only requested once the guide is on, on a wide screen with
 * WebGL — with the guide off the page downloads nothing extra.
 */
const World = dynamic(() => import("./world"), { ssr: false, loading: () => null });

const KEY = "n2s-guide";
const EVENT = "n2s-guide-change";

/* ---------- small external stores (no setState-in-effect) ---------- */

function subscribeOn(cb: () => void) {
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
    /* private mode: the switch still works for this page view */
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

/* ---------- the controller ---------- */

export function Guide({ stops }: { stops: Stop[] }) {
  // Session fallback for when localStorage throws (private mode).
  const [memOn, setMemOn] = useState<boolean | null>(null);
  const storedOn = useSyncExternalStore(subscribeOn, readOn, () => false);
  const on = memOn ?? storedOn;
  const reduced = useMedia("(prefers-reduced-motion: reduce)");
  const phone = useMedia("(max-width: 640px)");
  const webgl = useSyncExternalStore(noop, hasWebGL, () => false);
  const use3D = on && !phone && webgl;

  const [index, setIndex] = useState(0);
  // The character is standing at `index` (bubble shows). In 2D, and in
  // reduced motion, it is always there: nothing walks.
  const [arrivedAt, setArrivedAt] = useState(-1);
  const arrived = !use3D || reduced || arrivedAt === index;
  const [ready, setReady] = useState(false);

  const setOn = useCallback((v: boolean) => {
    setMemOn(v);
    writeOn(v);
    if (v) setReady(false);
  }, []);

  // Esc hides it, immediately.
  useEffect(() => {
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOn(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on, setOn]);

  // Scroll sync: the stop whose section crosses the middle of the viewport.
  // Paused for a moment after Next/Back, so a smooth scroll past other
  // sections does not drag the character back and forth.
  const lockUntil = useRef(0);
  useEffect(() => {
    if (!on) return;
    const els = stops
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => !!el);
    const io = new IntersectionObserver(
      (entries) => {
        if (performance.now() < lockUntil.current) return;
        const hit = entries.find((e) => e.isIntersecting);
        if (!hit) return;
        const i = stops.findIndex((s) => s.id === hit.target.id);
        if (i >= 0) setIndex(i);
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [on, stops]);

  const go = useCallback(
    (i: number) => {
      const next = (i + stops.length) % stops.length;
      setIndex(next);
      lockUntil.current = performance.now() + (reduced ? 150 : 1200);
      document
        .getElementById(stops[next]!.id)
        ?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
    },
    [reduced, stops],
  );
  const next = useCallback(() => go(index + 1), [go, index]);
  const back = useCallback(() => go(index - 1), [go, index]);

  const stop = stops[index]!;
  const last = index === stops.length - 1;

  return (
    <>
      <button
        type="button"
        className="gd-toggle mo-switch font-mono"
        aria-pressed={on}
        onClick={() => setOn(!on)}
      >
        Guide: {on ? "on" : "off"}
      </button>

      {use3D && (
        <div className="gd-strip" data-ready={ready ? "" : undefined} aria-hidden="true">
          <World
            stops={stops}
            index={index}
            reduced={reduced}
            onArrive={setArrivedAt}
            onCharacter={next}
            onReady={() => setReady(true)}
          />
        </div>
      )}

      {on && (
        <aside
          className={`gd-bubble ${use3D ? "gd-bubble--3d" : "gd-bubble--2d"}`}
          data-show={arrived && (!use3D || ready) ? "" : undefined}
          aria-live="polite"
          aria-label="Guide"
        >
          {!use3D && (
            <svg className="gd-badge" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="5" y="7" width="14" height="11" rx="3" />
              <circle cx="9.5" cy="12.5" r="1.3" />
              <circle cx="14.5" cy="12.5" r="1.3" />
              <path d="M12 7V4.5" />
              <circle cx="12" cy="3.6" r="1" />
            </svg>
          )}
          <p className="gd-bubble-head font-mono">
            {String(index + 1).padStart(2, "0")} / {String(stops.length).padStart(2, "0")} · {stop.sign}
          </p>
          <p className="gd-bubble-title">{stop.title}</p>
          <p className="gd-bubble-line">{stop.line}</p>
          <div className="gd-bubble-nav font-mono">
            <button type="button" onClick={back} disabled={index === 0}>
              ← Back
            </button>
            <button type="button" onClick={next}>
              {last ? "Start again" : "Next →"}
            </button>
            <button type="button" onClick={() => setOn(false)} aria-label="Hide the guide (Esc)" title="Hide (Esc)">
              ×
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
