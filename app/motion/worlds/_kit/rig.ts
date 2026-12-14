/**
 * The camera clock shared by the DOM shell and the Canvas. One mutable
 * object (no React state per frame): the shell sets the target stop, the
 * scene's frame loop advances `p`, the continuous position along the
 * authored path (0 = intro, 1 = first project …). Flights are tweens with
 * a soft ease in and out, longer for longer jumps; a new target mid-flight
 * starts from where the camera is. Reduced motion: every change is a cut.
 */
export type Rig = {
  index: number;
  p: number;
  from: number;
  t0: number;
  dur: number;
  /** 0 → 1 over the intro; 1 once skipped or done. */
  intro: number;
  introT0: number;
  /** Intro length in seconds (INTRO_S unless a demo asks for longer). */
  introS: number;
  reduced: boolean;
  /** Pointer, -1…1, for a slight parallax (never on reduced motion). */
  px: number;
  py: number;
  /** Pulled back to the room (Desk): target 0/1, `o` eased toward it. */
  out: 0 | 1;
  o: number;
  oFrom: number;
  oT0: number;
  oDur: number;
};

export const INTRO_S = 3.6;

export function makeRig(reduced: boolean, introS = INTRO_S): Rig {
  return { index: 0, p: 0, from: 0, t0: 0, dur: 0, intro: reduced ? 1 : 0, introT0: -1, introS, reduced, px: 0, py: 0, out: 0, o: 0, oFrom: 0, oT0: 0, oDur: 0 };
}

/** Soft in, long soft out: a quintic-ish blend that never snaps. */
export const ease = (t: number) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2);
export const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
export const smooth = (a: number, b: number, t: number) => {
  const x = clamp01((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};

export function setTarget(rig: Rig, index: number, now = performance.now()) {
  if (index === rig.index) return;
  const dist = Math.abs(index - rig.p);
  rig.from = rig.p;
  rig.index = index;
  rig.t0 = now;
  rig.dur = rig.reduced ? 0 : Math.min(2800, 1500 + 380 * (dist - 1));
  if (rig.reduced) rig.p = index;
}

/** Advance the clock; returns true while something is still moving. */
export function stepRig(rig: Rig, now = performance.now()) {
  if (rig.introT0 >= 0 && rig.intro < 1) rig.intro = clamp01((now - rig.introT0) / (rig.introS * 1000));
  if (rig.p !== rig.index) {
    const t = rig.dur <= 0 ? 1 : clamp01((now - rig.t0) / rig.dur);
    rig.p = rig.from + (rig.index - rig.from) * ease(t);
    if (t >= 1) rig.p = rig.index;
  }
  if (rig.o !== rig.out) {
    const t = rig.oDur <= 0 ? 1 : clamp01((now - rig.oT0) / rig.oDur);
    rig.o = rig.oFrom + (rig.out - rig.oFrom) * ease(t);
    if (t >= 1) rig.o = rig.out;
  }
  return rig.intro < 1 || rig.p !== rig.index || rig.o !== rig.out;
}

/** Pull back to the room (1) or push into the screen (0). Leaving is the
 *  exit, so it is quicker than going in. */
export function setOut(rig: Rig, out: 0 | 1, now = performance.now()) {
  if (rig.out === out) return;
  rig.oFrom = rig.o;
  rig.out = out;
  rig.oT0 = now;
  rig.oDur = rig.reduced ? 0 : out ? 1300 : 2000;
  if (rig.reduced) rig.o = out;
}

/** Is the camera at rest on a stop (for screens that switch on)? */
export const atRest = (rig: Rig) => rig.p === rig.index && rig.intro >= 1 && rig.o === rig.out;

/** Small mutators, so components never assign into the rig themselves. */
export function startIntro(rig: Rig, now = performance.now()) {
  rig.introT0 = now;
}
export function skipIntro(rig: Rig) {
  rig.intro = 1;
}
export function setPointer(rig: Rig, x: number, y: number) {
  rig.px = x;
  rig.py = y;
}
