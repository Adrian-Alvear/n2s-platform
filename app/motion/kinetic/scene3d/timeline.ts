/**
 * K11–K14 (round 13): timing for the 3D intros. Pure helpers; the models
 * read `clock.t` (seconds since the intro started) every rendered frame.
 */
export type Kind3D = "desk" | "car" | "ship" | "assemble";
export const END3D: Record<Kind3D, number> = { desk: 2.4, car: 2.8, ship: 2.8, assemble: 2.8 };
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
