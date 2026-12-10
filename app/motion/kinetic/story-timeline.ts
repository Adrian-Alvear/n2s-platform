/**
 * K7 (round 11b): the project told as a short story, a pure function of
 * time. Beats, each long enough to read: the problem; what was built (one
 * `built` item at a time, in full, while its lane fills); how it works (the
 * first `howItWorks` item) while the screenshot grows in at the end of the
 * lanes; then it settles: the screenshot large, the lanes left as a short
 * trace feeding into it, the stack line under it. All text is the record's.
 *
 * Positions are fractions of the stage (x of width, y of height).
 */
export const PROBLEM = [0, 4.5] as const;
export const ITEM = 4.4;
export const BUILT0 = PROBLEM[1];
export const HOW = [BUILT0 + 3 * ITEM, BUILT0 + 3 * ITEM + 4.8] as const;
export const END = HOW[1] + 1.1;

export const LANE_Y = [0.52, 0.64, 0.76] as const;
/** Lanes run x0 → x1; their bars fill to FILL, the rest joins the image. */
export const LANE = { x0: 0.06, x1: 0.6, fill: 0.56 } as const;
/** The image's settled box, and where it sits during the "how" beat. */
export const FINAL = { x: 0.13, y: 0.05, w: 0.83, h: 0.78 } as const;
const MID = { x: 0.6, y: 0.46, w: 0.34 } as const;
const TRACE = { x0: 0.03, w: 0.1 } as const;

export type Beat = "problem" | "built" | "how" | "done";
export type Caption = { beat: Beat; item: number };

/** Reduced motion: one still per beat, in order. */
export const STILLS = [
  PROBLEM[1] - 1,
  BUILT0 + ITEM - 0.6,
  BUILT0 + 2 * ITEM - 0.6,
  BUILT0 + 3 * ITEM - 0.6,
  HOW[1] - 0.5,
  END,
];

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

export function captionAt(t: number): Caption {
  if (t < BUILT0) return { beat: "problem", item: 0 };
  if (t < HOW[0]) return { beat: "built", item: Math.min(2, Math.floor((t - BUILT0) / ITEM)) };
  if (t < HOW[1]) return { beat: "how", item: 0 };
  return { beat: "done", item: 0 };
}

export function frame(t: number) {
  const settle = seg(t, HOW[1], END);
  const join = seg(t, HOW[0] + 0.4, HOW[0] + 1.4);
  const appear = seg(t, HOW[0] + 0.2, HOW[0] + 1.2);
  const fullW = LANE.x1 - LANE.x0;
  const lanes = [0, 1, 2].map((i) => {
    const start = BUILT0 + i * ITEM;
    const intro = seg(t, start, start + 0.5);
    const fill = seg(t, start + 0.3, start + 3.6);
    const share = (LANE.fill - LANE.x0) / fullW;
    return {
      intro,
      bar: intro > 0.99 ? mix(fill * share, 1, join) : 0,
      /** Settle: the whole lane slides and shrinks into the short trace. */
      dx: (TRACE.x0 - LANE.x0) * settle,
      sx: mix(1, TRACE.w / fullW, settle),
      active: t >= start && t < start + ITEM && t < HOW[0],
    };
  });
  const sMid = MID.w / FINAL.w;
  return {
    lanes,
    numbers: 1 - settle,
    image: {
      o: appear,
      dx: (MID.x - FINAL.x) * (1 - settle),
      dy: (MID.y - FINAL.y) * (1 - settle),
      s: mix(sMid * mix(0.85, 1, appear), 1, settle),
    },
    caption: 1 - settle,
    stack: settle,
    done: t >= END,
  };
}
