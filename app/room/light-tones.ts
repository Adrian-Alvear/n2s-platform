/**
 * v9: the visitor's light colours. Every light sits somewhere on one tone
 * line, from night blue through violet, rose and dusk amber to candle,
 * warm 2700 K, neutral 3500 K and a cool 5000 K white. A light's colour is
 * its own designed colour (room-material.ts), re-tinted by how far its
 * tone sits from Warm: at Warm the room is exactly as designed. The tint
 * keeps brightness about level, so a blue lamp is as bright as a warm one.
 *
 * Changing a tone is a handful of uniform writes: nothing runs per frame.
 * No three.js here: the page imports this before the 3D loads. Colours are
 * linear RGB triples (three's working space), so the scene can use them
 * as they are.
 */

export const LIGHT_KEYS = ["desk", "floor", "pend", "track", "led"] as const;
export type LightKey = (typeof LIGHT_KEYS)[number];
export const LIGHT_NAMES: Record<LightKey, string> = {
  desk: "Desk lamp",
  floor: "Standing lamp",
  pend: "Pendants",
  track: "Track spots",
  led: "LED strip",
};

/** Tone stops: [position 0..1, colour]. Kelvin colours from the black-body
 *  curve, nudged to the room's palette. */
const STOPS: [number, string][] = [
  [0, "#5f7dff"],
  [0.14, "#8d6cff"],
  [0.28, "#e46fd0"],
  [0.4, "#ff7a6a"],
  [0.52, "#ff8a30"],
  [0.58, "#ff9a40"],
  [0.68, "#ffa95c"],
  [0.84, "#ffd2a8"],
  [1, "#fff1e6"],
];
/** Named points on the line. */
export const TONE = { night: 0.06, violet: 0.16, rose: 0.3, dusk: 0.42, candle: 0.58, warm: 0.68, neutral: 0.84, cool: 1 } as const;

/** Kelvin along the white part of the line (candle 1900 K … 5000 K). */
const KELVIN: [number, number][] = [
  [0.52, 1900],
  [0.58, 2200],
  [0.68, 2700],
  [0.84, 3500],
  [1, 5000],
];
/** The tone in words: Kelvin on the white part, a name on the colours. */
export function toneLabel(t: number) {
  if (t >= KELVIN[0]![0]) {
    let i = 0;
    while (i < KELVIN.length - 2 && KELVIN[i + 1]![0] <= t) i++;
    const [a, ka] = KELVIN[i]!;
    const [b, kb] = KELVIN[i + 1]!;
    const k = ka + ((t - a) / (b - a)) * (kb - ka);
    return `${Math.round(k / 100) * 100} K`;
  }
  return t < 0.1 ? "Blue" : t < 0.22 ? "Violet" : t < 0.35 ? "Rose" : "Dusk";
}

export type RGB = [number, number, number];
const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hexLinear = (h: string): RGB => [1, 3, 5].map((i) => toLinear(parseInt(h.slice(i, i + 2), 16) / 255)) as RGB;
const stopColors = STOPS.map(([, c]) => hexLinear(c));

/** The tone's colour, linear RGB. */
export function toneColor(t: number): RGB {
  const x = Math.min(1, Math.max(0, t));
  let i = 0;
  while (i < STOPS.length - 2 && STOPS[i + 1]![0] <= x) i++;
  const a = STOPS[i]![0];
  const k = (x - a) / (STOPS[i + 1]![0] - a);
  const p = stopColors[i]!;
  const q = stopColors[i + 1]!;
  return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2] + (q[2] - p[2]) * k];
}
/** The tone as a CSS colour (for the panel's swatches). */
export function toneCss(t: number) {
  const c = toneColor(t).map((v) => Math.round(Math.min(1, toSrgb(v)) * 255));
  return `rgb(${c[0]} ${c[1]} ${c[2]})`;
}

const lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const WARM = toneColor(TONE.warm);
/** The tint that moves a light designed at Warm to tone t, keeping its
 *  brightness: exactly (1, 1, 1) at Warm. */
export function toneTint(t: number): RGB {
  const c = toneColor(t);
  const k = lum(WARM) / Math.max(1e-4, lum(c));
  return [(c[0] / WARM[0]) * k, (c[1] / WARM[1]) * k, (c[2] / WARM[2]) * k];
}

export type Tones = Record<LightKey, number>;
export type PresetName = "warm" | "candle" | "neutral" | "dusk" | "night";
export const PRESETS: { name: PresetName; label: string; tones: Tones }[] = [
  { name: "warm", label: "Warm", tones: all(TONE.warm) },
  { name: "candle", label: "Candle", tones: all(TONE.candle) },
  { name: "neutral", label: "Neutral", tones: all(TONE.neutral) },
  // Dusk: amber lamps, rose pendants and spots, a pink strip.
  { name: "dusk", label: "Dusk", tones: { desk: 0.5, floor: 0.44, pend: 0.36, track: 0.33, led: 0.3 } },
  // Night: violet and blue, the desk lamp a soft violet.
  { name: "night", label: "Night", tones: { desk: 0.2, floor: 0.08, pend: 0.15, track: 0.03, led: 0.12 } },
];
function all(t: number): Tones {
  return { desk: t, floor: t, pend: t, track: t, led: t };
}

/** What the visitor chose: tones per light, on/off per light, and which
 *  preset (or "custom" once a slider moves). */
export type LightChoice = { preset: PresetName | "custom"; tones: Tones; on: Record<LightKey, boolean> };
export const DEFAULT_LIGHTS: LightChoice = {
  preset: "warm",
  tones: all(TONE.warm),
  on: { desk: true, floor: true, pend: true, track: true, led: true },
};
export const LIGHTS_STORE = "room-v9-lights";

/** A stored choice, checked field by field (a bad store is the default). */
export function readLights(raw: string | null): LightChoice {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<LightChoice> | null;
    if (!v || typeof v !== "object") return DEFAULT_LIGHTS;
    const tones = { ...DEFAULT_LIGHTS.tones };
    const on = { ...DEFAULT_LIGHTS.on };
    for (const k of LIGHT_KEYS) {
      const t = v.tones?.[k];
      if (typeof t === "number" && t >= 0 && t <= 1) tones[k] = t;
      const o = v.on?.[k];
      if (typeof o === "boolean") on[k] = o;
    }
    const preset = PRESETS.some((p) => p.name === v.preset) ? (v.preset as PresetName) : "custom";
    return { preset, tones, on };
  } catch {
    return DEFAULT_LIGHTS;
  }
}

/** The preset whose tones these are, if any. */
export function presetOf(tones: Tones): PresetName | "custom" {
  const p = PRESETS.find((p) => LIGHT_KEYS.every((k) => Math.abs(p.tones[k] - tones[k]) < 0.005));
  return p ? p.name : "custom";
}

/** The slider track: the tone line as a CSS gradient. */
export const TONE_GRADIENT = `linear-gradient(90deg, ${STOPS.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(", ")})`;
