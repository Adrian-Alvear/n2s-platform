/**
 * Quality tiers for the World demos.
 *   high   — desktop: full post, mirror floor, live K15 miniature in the scene.
 *   mid    — laptop / small GPU: lower DPR, cheaper reflections, same scene.
 *   low    — phone: DPR 1, no post except vignette, no live miniature
 *            (screenshots or name plates instead), fewer instances.
 *   poster — no WebGL: a still 2D list, nothing 3D is loaded.
 * `?tier=high|mid|low|poster` forces one (for screenshots and testing).
 */
export type Tier = "high" | "mid" | "low" | "poster";

export const DPR: Record<Exclude<Tier, "poster">, [number, number]> = {
  high: [1, 1.75],
  mid: [1, 1.25],
  low: [1, 1.5],
};

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

export function detectTier(): Tier {
  const forced = new URLSearchParams(location.search).get("tier");
  if (forced === "high" || forced === "mid" || forced === "low" || forced === "poster") return forced;
  if (!hasWebGL()) return "poster";
  const w = Math.min(innerWidth, screen.width || innerWidth);
  const coarse = matchMedia("(pointer: coarse)").matches;
  if (coarse && w < 900) return "low";
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (w < 1500 || cores <= 4 || mem <= 4) return "mid";
  return "high";
}

export const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
