import { MathUtils } from "three";

/**
 * The cinematic entrance (room v3), as plain curves of time in seconds:
 * the room holds dark, the lamp clicks on with a two-step flicker, the
 * room's light comes up and the camera settles (room-scene.tsx). Reduced
 * motion skips it: the room simply appears, lit.
 */
export const INTRO_SECONDS = 3.8;

/** The lamp: off, a two-step flicker, on. */
export function lampIntro(t: number) {
  if (t < 0.6) return 0;
  if (t < 0.66) return 0.75;
  if (t < 0.76) return 0.12;
  return MathUtils.smoothstep(t, 0.76, 0.95);
}

/** The room's ambient light: near black, then up. */
export const fadeIntro = (t: number) => 0.06 + 0.94 * MathUtils.smoothstep(t, 0.95, 2.9);
