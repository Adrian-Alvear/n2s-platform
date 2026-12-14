import * as THREE from "three";
import type { Pose } from "../premium/rail";
import type { WorldStop } from "../stops";

/**
 * Glass Figure's plan: an open dark floor, a gentle S-shaped walk with one
 * stop per site stop. The figure stands at each stop; a project's screen
 * floats beside it, turned toward where the camera waits. Camera poses are
 * authored per stop (in front for the intro, behind-and-beside after) and
 * the rail joins them.
 */
export const SCREEN_W = 1.5;
export const SCREEN_Y = 1.72;
export const STEP = 6.5;

export type Stand = {
  at: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  side: -1 | 1;
  /** Projects: the floating screen and its facing. */
  screen?: { pos: THREE.Vector3; rotY: number };
  /** Where the figure turns to when it rests here. */
  face: THREE.Vector3;
};

export function glassPlan(stops: WorldStop[]) {
  const n = stops.length;
  const pts = stops.map((_, k) => new THREE.Vector3(Math.sin(k * 0.55) * 1.1, 0, -k * STEP));
  const path = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
  const poses: Pose[] = [];
  let pi = 0;
  const portal = new THREE.Vector3();
  const stands: Stand[] = stops.map((s, k) => {
    const at = pts[k];
    const tangent = path.getTangent(n <= 1 ? 0 : k / (n - 1)).setY(0).normalize();
    const right = new THREE.Vector3(-tangent.z, 0, tangent.x);
    const side = (s.place === "project" ? (pi++ % 2 === 0 ? 1 : -1) : 1) as -1 | 1;
    const up = (y: number) => new THREE.Vector3(0, y, 0);
    let screen: Stand["screen"];
    let face = at.clone().add(tangent);
    if (s.place === "intro") {
      // The intro looks back at the figure from ahead of it.
      const cam = at.clone().addScaledVector(tangent, 4.4).addScaledVector(right, -0.8).add(up(1.45));
      poses.push({ pos: cam, look: at.clone().add(up(1.1)).addScaledVector(right, 0.95), focus: at.clone().add(up(1.0)) });
      face = cam.clone().setY(0);
    } else if (s.place === "work") {
      poses.push({ pos: at.clone().addScaledVector(tangent, -4.4).addScaledVector(right, 0.7).add(up(1.85)), look: at.clone().addScaledVector(tangent, 6).add(up(1.25)) });
    } else if (s.place === "project") {
      const pos = at.clone().addScaledVector(right, side * 2.3).addScaledVector(tangent, 1.4).add(up(SCREEN_Y));
      const cam = at.clone().addScaledVector(tangent, -4.1).addScaledVector(right, -side * 0.75).add(up(1.7));
      const d = new THREE.Vector3().subVectors(cam, pos).setY(0);
      screen = { pos, rotY: Math.atan2(d.x, d.z) };
      face = pos.clone().setY(0);
      // Frame figure and screen together, the pair a little right of centre (label on the left).
      const look = at.clone().lerp(pos, 0.5).setY(1.4).addScaledVector(right, -side * 0.15).addScaledVector(new THREE.Vector3().subVectors(cam, pos).setY(0).normalize().cross(new THREE.Vector3(0, 1, 0)), 0.45);
      poses.push({ pos: cam, look, focus: at.clone().lerp(pos, 0.62).setY(1.35) });
    } else if (s.place === "about") {
      const cam = at.clone().addScaledVector(tangent, -3.6).addScaledVector(right, 0.8).add(up(1.55));
      poses.push({ pos: cam, look: at.clone().add(up(1.1)).addScaledVector(right, -0.9), focus: at.clone().add(up(1.0)) });
      face = cam.clone().setY(0);
    } else {
      portal.copy(at).addScaledVector(tangent, 3.6);
      poses.push({ pos: at.clone().addScaledVector(tangent, -4.3).addScaledVector(right, 0.9).add(up(1.7)), look: portal.clone().add(up(1.5)).addScaledVector(right, -1.2), focus: at.clone().lerp(portal, 0.5).add(up(1.3)) });
      face = portal.clone();
    }
    return { at, tangent, right, side, screen, face };
  });
  const t0 = stands[0];
  const from: Pose = { pos: t0.at.clone().addScaledVector(t0.tangent, 10).add(new THREE.Vector3(0, 3.2, 0)), look: t0.at.clone().add(new THREE.Vector3(0, 1.2, 0)) };
  // A few tall slabs far out in the fog: scale and nothing else.
  const monoliths = [
    [-11.5, -6, 0.3],
    [12.5, -17, -0.4],
    [-13, -31, 0.2],
    [11.5, -42, 0.5],
    [-11, -53, -0.3],
    [13, -63, 0.1],
  ].map(([x, z, r]) => ({ x, z, r }));
  return { stands, path, poses, from, portal, monoliths, origin: t0.at.clone() };
}

export type GlassPlan = ReturnType<typeof glassPlan>;
