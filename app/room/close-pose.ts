import * as THREE from "three";
import { SCREEN } from "./room-geometry";

/** The room camera's vertical field of view, in degrees. */
export const FOV = 36;

/** v7: sitting at the desk, looking at the monitor. The screen (with its
 *  thin bezel) fills ~2/3 of a landscape view, the eye a little below its
 *  centre, looking very slightly down, so the stand, the desk top and the
 *  keyboard's back rows show at the bottom of the frame, the lamp's glow
 *  and the LED strip round it. Portrait (phones): the screen fills ~94 % of
 *  the width, seen from a step back and a little above, the keyboard below. */
export function closePose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const c = SCREEN.center;
  if (aspect < 1) {
    const d = SCREEN.width / 2 / (0.94 * t * aspect);
    pos.set(c.x, c.y + 0.3, c.z + d);
    target.set(c.x, c.y - 0.25, c.z);
    return;
  }
  // (Solved for: the screen's top edge inside the frame, the keyboard's
  // front edge too, the screen as large as that allows: ~66 % of 16:10.)
  const fill = 0.64;
  const d = Math.max(SCREEN.width / 2 / (fill * t * aspect), SCREEN.height / 2 / (fill * t));
  pos.set(c.x, c.y - 0.05, c.z + d);
  target.set(c.x, c.y - 0.07, c.z);
}

