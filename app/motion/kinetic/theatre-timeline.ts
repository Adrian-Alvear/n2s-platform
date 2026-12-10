/**
 * K6 (round 11): a project "loading" as a short theatre sequence, after the
 * Agent theatre concept on the axa/ideas branch (ca042ec,
 * app/ideas/theatre/timeline.ts). Same idea, a pure function of time that
 * the player only applies, but cut down to what every project's own record
 * supports: the problem as the task card, its first three `built` items as
 * lanes, the lanes fill and merge, and the final frame is its screenshot
 * (or its stack line). The original's verify gate, the lane sent back and
 * the "needs you" question describe AXA's flow; they are left out here so
 * no project is shown with steps its record doesn't state.
 *
 * Positions are fractions of the stage (x of width, y of height).
 */
export type Box = { x: number; y: number; o: number; s: number };

export const END = 3.4;
export const LANE_Y = [0.42, 0.58, 0.74] as const;
export const TRACK = { x0: 0.08, x1: 0.92 } as const;
const CARD = { x: 0.5, y: 0.17 };
const OUT = { x: 0.5, y: 0.92 };

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function laneAt(i: number, t: number) {
  const intro = seg(t, 0.5 + i * 0.08, 1.0 + i * 0.08);
  const progress = seg(t, 0.9 + i * 0.08, 1.9 + i * 0.22);
  const x = mix(TRACK.x0, TRACK.x1, progress);
  const merge = seg(t, 2.3 + i * 0.05, 2.75 + i * 0.05);
  const lx = mix(CARD.x, x, intro);
  const ly = mix(CARD.y, LANE_Y[i]!, intro);
  const token: Box = {
    x: mix(lx, OUT.x, merge),
    y: mix(ly, OUT.y, merge),
    o: t < 0.5 ? 0 : 1 - merge,
    s: 1,
  };
  return { intro, progress, token };
}

export function frame(t: number) {
  const enter = seg(t, 0, 0.5);
  const split = seg(t, 0.45, 0.95);
  const leave = seg(t, 2.35, 2.8);
  const final = seg(t, 2.6, 3.4);
  return {
    card: { x: CARD.x, y: mix(CARD.y - 0.05, CARD.y, enter), o: enter * (1 - 0.5 * split) * (1 - leave), s: 1 } as Box,
    lanes: [0, 1, 2].map((i) => laneAt(i, t)),
    /** Lanes, labels and tracks fade as the final frame arrives. */
    furniture: 1 - leave,
    final: { o: final, s: mix(0.97, 1, final) },
  };
}
