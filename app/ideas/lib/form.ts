import type { Finish } from "../../motion/sculpture-section";

/**
 * Text → form. Pure and deterministic: the same problem always gives the same
 * object, and nothing here touches the network or a model. Used by
 * /ideas/sculpt (live) and by /ideas/machine (the shape it ships into).
 * No three.js import, so it stays out of the first-load bundle and is
 * testable in Node.
 */

/** FNV-1a, 32 bit. */
export function hash32(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32: a small seeded PRNG, [0, 1). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The kit's eight finishes (app/motion, round 5), in a fixed order. */
export const FINISHES: { id: Finish; label: string }[] = [
  { id: "clay", label: "Clay" },
  { id: "glass", label: "Glass" },
  { id: "pearl", label: "Pearl" },
  { id: "chrome", label: "Chrome" },
  { id: "irid", label: "Iridescent" },
  { id: "particles", label: "Particles" },
  { id: "chromeGrain", label: "Chrome + grain" },
  { id: "particlesClay", label: "Particles → clay" },
];

export type FormParams = {
  /** 0 = round, 1 = boxy. */
  blend: number;
  /** Radians of turn per unit of height. */
  twist: number;
  /** Surface noise amplitude. */
  noise: number;
  freq: number;
  /** Height over width. */
  stretch: number;
  phase: [number, number, number];
  finish: Finish;
};

/** Case and spacing don't change the object; everything else does. */
export const normalise = (text: string) => text.trim().toLowerCase().replace(/\s+/g, " ");

export function formParams(text: string): FormParams {
  const r = rng(hash32(normalise(text)));
  return {
    blend: r(),
    twist: (r() * 2 - 1) * 1.8,
    noise: 0.03 + r() * 0.17,
    freq: 1.6 + r() * 2.6,
    stretch: 0.75 + r() * 0.55,
    phase: [r() * 6.283, r() * 6.283, r() * 6.283],
    finish: FINISHES[Math.floor(r() * FINISHES.length)]!.id,
  };
}

/**
 * Write the form's vertex positions for unit directions `dirs` into `out`,
 * scaled so the farthest vertex sits at `radius`.
 */
export function shapeInto(out: Float32Array, dirs: Float32Array, p: FormParams, radius = 1.4) {
  const [a, b, c] = p.phase;
  const f = p.freq;
  const sq = 1 / Math.sqrt(p.stretch);
  const blend = p.blend * 0.8; // never a hard cube
  let max = 0;
  for (let i = 0; i < dirs.length; i += 3) {
    const x = dirs[i]!;
    const y = dirs[i + 1]!;
    const z = dirs[i + 2]!;
    // Round ↔ box: project the direction onto the cube it sits in.
    const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z));
    let px = x + (x / m - x) * blend;
    let py = y + (y / m - y) * blend;
    let pz = z + (z / m - z) * blend;
    // Layered sines, seeded by the phases.
    const n =
      Math.sin(f * x + a) * Math.cos(f * y + b) +
      0.6 * Math.sin(1.7 * f * y + f * z + c) +
      0.4 * Math.cos(2.3 * f * z - f * x + a);
    const s = 1 + p.noise * n;
    px *= s * sq;
    py *= s * p.stretch;
    pz *= s * sq;
    // Twist around the vertical axis.
    const t = p.twist * py;
    const ct = Math.cos(t);
    const st = Math.sin(t);
    const tx = px * ct - pz * st;
    pz = px * st + pz * ct;
    px = tx;
    out[i] = px;
    out[i + 1] = py;
    out[i + 2] = pz;
    max = Math.max(max, px * px + py * py + pz * pz);
  }
  const k = radius / Math.sqrt(max || 1);
  for (let i = 0; i < out.length; i++) out[i]! *= k;
  return out;
}
