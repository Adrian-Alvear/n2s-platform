/**
 * Quality tiers for the premium demos (/motion/world/gallery, /glass).
 *
 *   high   — desktop: dpr up to 1.75, 512 px floor reflection, full post
 *            (bloom on lit screens, grain, vignette, chromatic aberration),
 *            live K15 miniatures on the active screen.
 *   medium — laptops / ≤4 cores / ≤4 GB: dpr 1.25, 256 px reflection,
 *            post without chromatic aberration, fewer dust motes.
 *   low    — phones: dpr 1, 128 px reflection, vignette only, screenshots
 *            instead of live miniatures, minimal dust.
 *
 * `?tier=high|medium|low` in the URL overrides the guess (for testing).
 */
export type Tier = "high" | "medium" | "low";

export type TierSettings = {
  dpr: [number, number];
  reflection: number;
  dust: number;
  bloom: boolean;
  grain: boolean;
  aberration: boolean;
  liveMini: boolean;
  /** Cube-map resolution for the glass figure's reflections. */
  cube: number;
};

export const TIERS: Record<Tier, TierSettings> = {
  high: { dpr: [1, 1.75], reflection: 512, dust: 700, bloom: true, grain: true, aberration: true, liveMini: true, cube: 256 },
  medium: { dpr: [1, 1.25], reflection: 256, dust: 350, bloom: true, grain: true, aberration: false, liveMini: true, cube: 128 },
  low: { dpr: [1, 1], reflection: 128, dust: 120, bloom: false, grain: false, aberration: false, liveMini: false, cube: 64 },
};

export function detectTier(): Tier {
  const q = new URLSearchParams(window.location.search).get("tier");
  if (q === "high" || q === "medium" || q === "low") return q;
  const phone = window.matchMedia("(max-width: 640px)").matches || window.matchMedia("(pointer: coarse)").matches;
  if (phone) return "low";
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 8;
  const mem = nav.deviceMemory ?? 8;
  if (cores <= 4 || mem <= 4 || window.innerWidth < 1280) return "medium";
  return "high";
}
