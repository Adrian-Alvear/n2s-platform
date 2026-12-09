"use client";

import { useSyncExternalStore } from "react";

/**
 * Proto v2 layers, each switchable from the dev panel (layer-panel.tsx) so
 * Adrian can keep or drop them one by one. The choice persists in
 * localStorage and is mirrored as data-l-<key>="on|off" on .pr-shell, which
 * is what the CSS-only layers key off.
 */
export const LAYERS = [
  { key: "travel", label: "1 Travelling sculpture" },
  { key: "curtain", label: "2 Page transitions" },
  { key: "ripple", label: "3 Image ripple" },
  { key: "magnetic", label: "4 Magnetic + micro" },
  { key: "now", label: "5 Now strip" },
] as const;
export type LayerKey = (typeof LAYERS)[number]["key"];
export type LayerState = Record<LayerKey, boolean>;

const STORE = "n2s-proto-layers";
const EVENT = "pr-layers";
// Ripple starts OFF: measured, its SVG filter made every frame slow while
// the pointer moved (p95 283 ms vs 50 ms without, software GL). It stays on
// the panel to try on a real GPU.
const DEFAULTS: LayerState = { travel: true, curtain: true, ripple: false, magnetic: true, now: true };

let cacheRaw: string | null | undefined;
let cache: LayerState = DEFAULTS;

function read(): LayerState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORE);
  } catch {
    /* storage off: defaults */
  }
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;
  try {
    cache = { ...DEFAULTS, ...(raw ? (JSON.parse(raw) as Partial<LayerState>) : {}) };
  } catch {
    cache = DEFAULTS;
  }
  return cache;
}

export function setLayer(key: LayerKey, on: boolean) {
  const next = { ...read(), [key]: on };
  try {
    localStorage.setItem(STORE, JSON.stringify(next));
  } catch {
    /* doesn't persist */
  }
  applyLayers(next);
  dispatchEvent(new Event(EVENT));
}

export function applyLayers(s: LayerState = read()) {
  const shell = document.querySelector<HTMLElement>(".pr-shell");
  if (!shell) return;
  for (const { key } of LAYERS) shell.dataset[`l${key[0]!.toUpperCase()}${key.slice(1)}`] = s[key] ? "on" : "off";
}

function subscribe(cb: () => void) {
  addEventListener(EVENT, cb);
  addEventListener("storage", cb);
  return () => {
    removeEventListener(EVENT, cb);
    removeEventListener("storage", cb);
  };
}

export function useLayers(): LayerState {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}

function subscribeReduced(cb: () => void) {
  const m = matchMedia("(prefers-reduced-motion: reduce)");
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
/** Reduced motion turns every moving layer into its static fallback. */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReduced,
    () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}
