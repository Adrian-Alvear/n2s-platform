import { smooth } from "../_kit/rig";

/** Where things are in the Night Studio Desk room (metres). */
export const DESK_Y = 0.75;
export const WALL_Z = -0.56;
export const SCREEN = { w: 0.62, h: 0.62 * (9 / 16), x: 0.04, y: DESK_Y + 0.33, z: -0.17 };
/** The screen's DOM is 1280×720 px. */
export const PX = { w: 1280, h: 720 };
export const LAMP = {
  base: [-0.56, -0.08] as [number, number],
  head: [-0.42, 1.32, -0.02] as [number, number, number],
  target: [-0.12, DESK_Y, 0.06] as [number, number, number],
};

/**
 * The intro, as fractions of its 7 s: the dark room holds, the lamp clicks
 * on (a short flicker as the filament catches), the screen powers on, and
 * the camera dollies in slowly, then pushes into the screen.
 */
export const INTRO_S = 7;
export const LAMP_AT = 0.13;
export const SCREEN_AT = 0.34;

export function lampOn(t: number) {
  if (t < LAMP_AT) return 0;
  const up = smooth(LAMP_AT, LAMP_AT + 0.02, t);
  const dip = 1 - 0.45 * smooth(LAMP_AT + 0.02, LAMP_AT + 0.03, t) * (1 - smooth(LAMP_AT + 0.03, LAMP_AT + 0.05, t));
  return up * dip;
}
export const screenOn = (t: number) => smooth(SCREEN_AT, SCREEN_AT + 0.14, t);
