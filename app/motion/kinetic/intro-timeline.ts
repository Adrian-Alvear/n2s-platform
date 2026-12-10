/**
 * K8–K10 (round 12): three short intros for the media stage, each a pure
 * function of time t (seconds) that the player applies. Values only, no DOM.
 */
export type Kind = "assemble" | "camera" | "mask";
export const END: Record<Kind, number> = { assemble: 2.1, camera: 2.9, mask: 2.4 };
export const STRIPS = 8;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const seg = (t: number, a: number, b: number) => {
  const x = clamp((t - a) / (b - a));
  return x * x * (3 - 2 * x);
};
const mix = (a: number, b: number, k: number) => a + (b - a) * k;

/** K8: pieces fold down from their top edge and lock in, left to right. */
export function assembleAt(t: number, pieces: number) {
  const step = Math.min(0.09, 1.1 / Math.max(1, pieces));
  return {
    pieces: Array.from({ length: pieces }, (_, i) => {
      const k = seg(t, i * step, i * step + 0.7);
      return { o: k, rx: (1 - k) * 80, ty: (1 - k) * 0.12 };
    }),
    caption: seg(t, 1.2, 1.9),
    done: t >= END.assemble,
  };
}

/** K9: push in on the top-left, pan across, pull back to the full frame.
 *  s is the zoom, (fx, fy) the image point held at the box centre. */
export function cameraAt(t: number) {
  const pan = seg(t, 0, 1.5);
  const out = seg(t, 1.3, END.camera);
  return {
    s: mix(1.9, 1, out),
    fx: mix(mix(0.22, 0.66, pan), 0.5, out),
    fy: mix(mix(0.18, 0.4, pan), 0.5, out),
    box: seg(t, 0, 0.35),
    marks: seg(t, 0, 0.3) * (1 - out),
  };
}

/** K10: the image through the name's letters, then a circle opens it. */
export function maskAt(t: number) {
  const open = seg(t, 0.85, END.mask);
  return {
    name: seg(t, 0, 0.35) * (1 - seg(t, 1.05, 1.6)),
    nameScale: mix(0.94, 1.04, seg(t, 0, 1.6)),
    radius: mix(0, 75, open),
  };
}
