import * as THREE from "three";

/**
 * The authored camera rail shared by the premium demos. There is no free
 * camera: progress `p` runs from 0 (first stop) to n-1 (last stop) and every
 * camera pose is read off two curves (positions and look targets) authored
 * per stop. Scroll nudges a target; when the wheel rests the target settles
 * on the nearest stop. `p` follows the target with soft, critically damped
 * easing. Reduced motion: `p` jumps (cuts), no easing.
 *
 * Shared, mutable, frame-loop state: written in input handlers and frame
 * callbacks, never during render.
 */
export const R = {
  n: 1,
  p: 0,
  target: 0,
  reduced: false,
  /** performance.now() of the last input (ambient motion sleeps after a while). */
  lastInput: 0,
  /** Set while the intro runs: input is a skip, not a move. */
  intro: true,
  skip: false,
  /** Seconds into the intro (advances once the shaders are warm). */
  introT: 0,
  ready: false,
  /** Rail velocity, stops per second. */
  v: 0,
};

/**
 * Step p toward target: a critically damped spring (soft start, soft stop,
 * no overshoot) with a speed cap, so a long jump reads as travel rather
 * than a whip. Reduced motion: p already equals target (cuts).
 */
export function stepRail(dt: number, maxSpeed: number, stiffness = 7) {
  if (R.reduced) {
    R.p = R.target;
    R.v = 0;
    return;
  }
  const damping = 2 * Math.sqrt(stiffness);
  const a = stiffness * (R.target - R.p) - damping * R.v;
  R.v = THREE.MathUtils.clamp(R.v + a * dt, -maxSpeed, maxSpeed);
  R.p += R.v * dt;
  if (Math.abs(R.target - R.p) < 1e-4 && Math.abs(R.v) < 1e-3) {
    R.p = R.target;
    R.v = 0;
  }
}

/** Advance the intro clock (or jump to its end on skip); returns seconds in. Ends the intro at `end`. */
export function advanceIntro(dt: number, end: number) {
  if (R.skip || !R.intro) R.introT = end;
  else R.introT = Math.min(end, R.introT + Math.min(dt, 1 / 30));
  if (R.introT >= end) R.intro = false;
  return R.introT;
}

/** The stop the rail is resting at, or -1 while travelling. */
export const restingAt = () => (Math.abs(R.p - Math.round(R.p)) < 0.06 && Math.abs(R.v) < 0.25 ? Math.round(R.p) : -1);

export function resetRail(n: number, start: number, reduced: boolean) {
  R.n = n;
  R.p = start;
  R.target = start;
  R.reduced = reduced;
  R.lastInput = performance.now();
  R.intro = !reduced;
  R.skip = false;
  R.introT = 0;
  R.ready = false;
  R.v = 0;
}

export const clampStop = (x: number) => Math.min(R.n - 1, Math.max(0, x));

/** Go to a stop (keys, dots, clicks). */
export function goTo(i: number) {
  R.lastInput = performance.now();
  R.target = clampStop(Math.round(i));
  if (R.reduced) R.p = R.target;
}

let snapTimer = 0;
/** A wheel or drag delta, in stops. Settles on a stop when input rests. */
export function nudge(stops: number) {
  R.lastInput = performance.now();
  if (R.reduced) {
    // Cuts only: one notch, one stop.
    if (Math.abs(stops) > 0.05) goTo(Math.round(R.target) + Math.sign(stops));
    return;
  }
  R.target = clampStop(R.target + stops);
  window.clearTimeout(snapTimer);
  snapTimer = window.setTimeout(() => {
    R.target = clampStop(Math.round(R.target + (R.target - R.p) * 0.35));
  }, 160);
}

/** `focus`: what the stop is about. Landscape frames it off-centre (room for the label); portrait centres it and steps back. */
export type Pose = { pos: THREE.Vector3; look: THREE.Vector3; focus?: THREE.Vector3 };

/** Curves through the stop poses; read them at progress p. */
export function makeRail(poses: Pose[]) {
  const pos = new THREE.CatmullRomCurve3(poses.map((p) => p.pos), false, "centripetal", 0.5);
  const look = new THREE.CatmullRomCurve3(poses.map((p) => p.look), false, "centripetal", 0.5);
  const focus = new THREE.CatmullRomCurve3(poses.map((p) => p.focus ?? p.look), false, "centripetal", 0.5);
  const n = poses.length;
  const f = new THREE.Vector3();
  return {
    /** `portrait` (0..1): how far to re-frame for a tall screen. */
    at(p: number, outPos: THREE.Vector3, outLook: THREE.Vector3, portrait = 0) {
      const t = n <= 1 ? 0 : THREE.MathUtils.clamp(p / (n - 1), 0, 1);
      pos.getPoint(t, outPos);
      look.getPoint(t, outLook);
      if (portrait > 0) {
        focus.getPoint(t, f);
        outLook.lerp(f, portrait);
        // Step back along the line to the focus so the subject fits a narrow frame.
        outPos.sub(f).multiplyScalar(1 + 0.45 * portrait).add(f);
      }
    },
  };
}

export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const seg = (t: number, a: number, b: number) => Math.min(1, Math.max(0, (t - a) / (b - a)));
