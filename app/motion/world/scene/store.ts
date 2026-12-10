import * as THREE from "three";

/**
 * Per-frame state shared by the scene's parts. Mutated only inside frame
 * callbacks and effects, never during render, so the frame loop costs no
 * React renders. One world is mounted at a time; `resetWorld` runs on mount.
 */
export const W = {
  /** Seconds into the entrance; >= ENTRANCE_END means done. */
  entrance: 0,
  skip: false,
  reduced: false,
  light: false,
  /** The robot, for the camera, the bubble and the dust. */
  robot: new THREE.Vector3(),
  robotWalking: false,
  /** Truck run: seconds since it set off, or -1 before. */
  truck: -1,
  /** Per kiosk: seconds since its screen was delivered, or -1. */
  delivered: [] as number[],
  /** Laptop at the About place: seconds since it started assembling. */
  laptop: -1,
  /** performance.now() of the last input; ambient motion sleeps after a while. */
  lastInput: 0,
  /** Elapsed scene time (s), advanced by the camera rig every frame. */
  time: 0,
};

export function resetWorld(opts: { reduced: boolean; light: boolean; kiosks: number }) {
  W.entrance = 0;
  W.skip = false;
  W.reduced = opts.reduced;
  W.light = opts.light;
  W.robotWalking = false;
  W.truck = -1;
  W.delivered = Array.from({ length: opts.kiosks }, () => -1);
  W.laptop = -1;
  W.lastInput = performance.now();
  W.time = 0;
}

/* ---------------- timing ---------------- */

export const ENTRANCE = {
  fly: 3.4,
  robotDrop: 2.9,
  robotLand: 3.45,
  wave: 3.6,
  end: 5.0,
};
export const entranceDone = () => W.entrance >= ENTRANCE.end;

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 between a and b, linear. */
export const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a));
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
/** An underdamped spring from 0 to 1 starting at x = 0 (s): overshoots, settles. */
export function spring(x: number, omega = 12, zeta = 0.42) {
  if (x <= 0) return 0;
  const wd = omega * Math.sqrt(1 - zeta * zeta);
  return 1 - Math.exp(-zeta * omega * x) * (Math.cos(wd * x) + ((zeta * omega) / wd) * Math.sin(wd * x));
}
/** Has the spring settled (within 0.2 %)? */
export const springDone = (x: number, omega = 12, zeta = 0.42) => x > 5 / (zeta * omega);
