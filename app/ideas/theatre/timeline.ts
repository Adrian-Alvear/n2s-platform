/**
 * /ideas/theatre — the replay as a pure function of time. ILLUSTRATIVE: the
 * timings and the one bounced lane are authored, not recorded from AXA.
 *
 * frame(t, choice) says where everything is at time t (seconds); the player
 * only applies it (transform / opacity / text). Positions are fractions of
 * the stage's width (x) and height (y).
 */

export type Choice = "yes" | "no" | null;
export type Box = { x: number; y: number; o: number; s: number };

export const END = 10;
/** The replay holds here until the visitor answers. */
export const HOLD = 8.7;

export const LANE_Y = [0.42, 0.56, 0.7] as const;
export const TRACK = { x0: 0.2, x1: 0.68 } as const;
export const GATE_X = 0.76;
const PASS_X = 0.86;
const OUT = { x: 0.5, y: 0.88 };
const CARD = { x: 0.5, y: 0.12 };

/** Beats: the caption (copy quoted from the repo) and, for reduced motion,
 *  the still frame shown for each. */
export const BEATS = [
  {
    at: 0,
    still: 1.3,
    name: "Task",
    text: "One terminal hub for every session, and a commander session that runs the others.",
  },
  {
    at: 1.4,
    still: 2.35,
    name: "Split",
    text: "A commander opens a session per project, hands each its work and checks the results.",
  },
  {
    at: 2.4,
    still: 4.6,
    name: "Work",
    text: "Live lanes for every session with what it is doing, what needs you and what failed.",
  },
  {
    at: 4.7,
    still: 7.45,
    name: "Verify",
    text: "If a session edits code and tries to finish without running a check, the verify gate sends it back once.",
  },
  {
    at: 7.5,
    still: HOLD,
    name: "Needs you",
    text: "Only one-way doors wait for you: anything that ships, deploys, publishes or spends stops in the approval bar.",
  },
  {
    at: 8.9,
    still: END,
    name: "Shipped",
    text: "Shipped, not demoed. The work is judged by what runs, not by what was presented.",
  },
] as const;

export function beatAt(t: number): number {
  let b = 0;
  BEATS.forEach((x, i) => {
    if (t >= x.at) b = i;
  });
  return b;
}

const clamp = (v: number) => Math.min(1, Math.max(0, v));
/** Eased local progress of t over [a, b]. */
const seg = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** One lane's script. `back` = the lane that is sent back once. */
type Lane = { work: [number, number]; gate: number; back?: { at: number; to: number; redo: [number, number] } };
export const LANES: Lane[] = [
  { work: [2.4, 4.4], gate: 4.4 },
  { work: [2.4, 4.8], gate: 4.8, back: { at: 5.1, to: 0.6, redo: [5.6, 6.8] } },
  { work: [2.4, 5.4], gate: 5.4 },
];

export type LaneState = "idle" | "working" | "checking" | "sent back" | "passed";

export function laneAt(i: number, t: number) {
  const L = LANES[i]!;
  const intro = seg(t, 1.6 + i * 0.1, 2.3 + i * 0.1);
  let progress = seg(t, L.work[0], L.work[1]);
  let x = mix(TRACK.x0, TRACK.x1, progress);
  let state: LaneState = t < L.work[0] ? "idle" : "working";
  let gate = L.gate;
  if (L.back) {
    // Reaches the gate, bounces back to `to`, works again, returns.
    const reach = seg(t, L.gate, L.gate + 0.3);
    const bounce = seg(t, L.back.at, L.back.at + 0.4);
    const redo = seg(t, L.back.redo[0], L.back.redo[1]);
    if (t >= L.back.at) {
      progress = mix(1, L.back.to, bounce) + (1 - L.back.to) * redo;
      x = mix(TRACK.x0, TRACK.x1, progress);
      state = t < L.back.redo[0] ? "sent back" : "working";
      gate = L.back.redo[1];
    } else if (t >= L.gate) {
      x = mix(TRACK.x1, GATE_X, reach);
      state = "checking";
    }
  }
  if (!L.back || t >= L.back.redo[1]) {
    const reach = seg(t, gate, gate + 0.3);
    const pass = seg(t, gate + 0.3, gate + 0.6);
    if (t >= gate) {
      x = mix(mix(TRACK.x1, GATE_X, reach), PASS_X, pass);
      state = t >= gate + 0.4 ? "passed" : "checking";
    }
  }
  // Chips fly from the task card to their lane, then ride the bar's head.
  const merge = seg(t, 7.6 + i * 0.06, 8.2 + i * 0.06);
  const lx = mix(CARD.x, x, intro);
  const ly = mix(CARD.y, LANE_Y[i]!, intro);
  const token: Box = {
    x: mix(lx, OUT.x, merge),
    y: mix(ly, OUT.y, merge),
    o: t < 1.6 ? 0 : 1 - merge,
    s: 1,
  };
  return { progress, state, token, intro };
}

export function frame(t: number, choice: Choice) {
  const enter = seg(t, 0, 0.9);
  const draw = seg(t, 1.0, 1.6);
  const decision = seg(t, 8.2, 8.7);
  const resolved = choice !== null && t >= 8.9;
  const outcome = choice === null ? 0 : seg(t, 8.9, 9.6);
  return {
    card: { x: CARD.x, y: mix(CARD.y - 0.08, CARD.y, enter), o: enter * (1 - 0.45 * draw), s: 1 } as Box,
    /** The commander's hairline (DRAW, scaleX) and label. */
    commander: { draw, o: draw },
    lanes: [0, 1, 2].map((i) => laneAt(i, t)),
    gate: { draw: seg(t, 2.2, 2.8) },
    decision: { o: resolved ? 1 - outcome : decision, s: mix(0.96, 1, decision) },
    outcome: { o: outcome, y: mix(0.02, 0, outcome) },
    // "Shipped" only after a yes; otherwise the replay stays on "Needs you".
    beat: choice !== "yes" && t > HOLD ? 4 : beatAt(t),
  };
}
