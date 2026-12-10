/**
 * K11–K14 (round 13): timing for the 3D intros. Pure helpers; the models
 * read `clock.t` (seconds since the intro started) every rendered frame.
 */
export type Kind3D = "desk" | "car" | "ship" | "assemble" | "film" | "fog";
export const END3D: Record<Kind3D, number> = { desk: 2.4, car: 2.8, ship: 2.8, assemble: 2.8, film: 1.45, fog: 1.6 };
export type Clock = { t: number };

export const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Smoothstep progress of t over [a, b]. */
export const seg = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
export const easeOut = (t: number, a: number, b: number) => 1 - (1 - clamp((t - a) / (b - a))) ** 3;
/** Overshoots a little, then lands: the "click" of a part locking in. */
export const easeOutBack = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  const c = 1.6;
  return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2;
};
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** The screen's centre in every scene; models are built around it. */
export const SCREEN_Y = 0.1;

/** The screen's size in world units, at the texture's own aspect ratio. */
export function fitScreen(aspect: number) {
  const maxW = 1.6;
  const maxH = 1.0;
  return aspect > maxW / maxH ? { w: maxW, h: maxW / aspect } : { w: maxH * aspect, h: maxH };
}

/** CRT-style power on: a thin line that opens to the full screen. */
export const powerOn = (t: number, a: number) => ({
  sy: Math.max(0.006, easeOut(t, a + 0.12, a + 0.42)),
  sx: Math.max(0.02, easeOut(t, a, a + 0.14)),
  // Flickers while it warms up, then holds at full brightness.
  glow: t < a ? 0 : 1 - 0.35 * Math.abs(Math.sin((t - a) * 26)) * (1 - seg(t, a, a + 0.6)),
});

/**
 * Round 14: an underdamped spring as a pure function of time, so every frame
 * (and the reduced-motion final frame) is exact. 0 before `a`, overshoots
 * ~15%, and is exactly 1 once settled.
 */
export function spring(t: number, a: number, omega = 11, zeta = 0.5) {
  const x = t - a;
  if (x <= 0) return 0;
  if (x > 7 / (zeta * omega)) return 1;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * omega * x) * (Math.cos(wd * x) + ((zeta * omega) / wd) * Math.sin(wd * x));
}
/** A decaying wobble after an impact at `a` (0 before it, → 0 after). */
export const wobble = (t: number, a: number, freq = 16, decay = 7) =>
  t <= a ? 0 : Math.exp(-(t - a) * decay) * Math.sin((t - a) * freq);

/** Screen power-on from `a`: a two-step flicker, then an ease up to full;
 *  `reveal` wipes the picture in top to bottom just after. */
export function screenOn(t: number, a: number) {
  const x = t - a;
  let power = 0;
  if (x > 0.62) power = 1;
  else if (x > 0.24) power = 0.35 + 0.65 * (1 - (1 - (x - 0.24) / 0.38) ** 3);
  else if (x > 0.18) power = 0.2;
  else if (x > 0.12) power = 0.75;
  else if (x > 0.06) power = 0.08;
  else if (x > 0) power = 0.5;
  return { power, reveal: seg(t, a + 0.14, a + 0.7) };
}

/** Camera distance that fits a W × H area (world units) in view. */
export function fitDistance(fovDeg: number, aspect: number, W: number, H: number, margin = 1.1) {
  const half = Math.max(H / 2, W / 2 / aspect) * margin;
  return half / Math.tan((fovDeg * Math.PI) / 360);
}
