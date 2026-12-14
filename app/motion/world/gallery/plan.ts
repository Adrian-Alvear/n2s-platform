import * as THREE from "three";
import type { Pose } from "../premium/rail";
import type { WorldStop } from "../stops";

/**
 * Dark Gallery's floor plan: one brutalist hall down -z. A bay per project
 * (a slab under a screen, alternating sides, turned toward the aisle),
 * square columns and ceiling beams between the bays, a slit of skylight
 * over each slab, an empty lit bay for About and a lit doorway in the end
 * wall for Contact. Camera poses are authored per stop; the rail joins them.
 */
export const HALL = { half: 4.8, height: 6.4, back: 12, bay: 6.4, first: -5 };
export const SLAB = { w: 1.9, h: 0.92, d: 1.15 };
export const SCREEN_W = 1.6;
export const SCREEN_Y = SLAB.h + 0.1 + (SCREEN_W * 0.75) / 2;

export type Bay = { x: number; z: number; side: -1 | 1; rot: number; screen: THREE.Vector3; normal: THREE.Vector3 };

export function galleryPlan(stops: WorldStop[]) {
  const projects = stops.filter((s) => s.place === "project");
  const n = projects.length;
  const { bay, first, half, height } = HALL;
  const bays: Bay[] = projects.map((_, i) => {
    const side = (i % 2 === 0 ? -1 : 1) as -1 | 1;
    const x = side * 2.05;
    const z = first - i * bay;
    const rot = -side * 0.5;
    const normal = new THREE.Vector3(Math.sin(rot), 0, Math.cos(rot));
    return { x, z, side, rot, normal, screen: new THREE.Vector3(x, SCREEN_Y, z) };
  });
  const aboutZ = first - n * bay - 1.2;
  const endZ = aboutZ - 9;
  const columns: number[] = [];
  for (let z = first + bay / 2; z > endZ + 1; z -= bay) columns.push(z);

  const poses: Pose[] = [];
  let b = 0;
  for (const s of stops) {
    if (s.place === "intro") poses.push({ pos: new THREE.Vector3(0, 1.75, 9), look: new THREE.Vector3(0, 2.3, -24), focus: new THREE.Vector3(0, 1.9, 1) });
    else if (s.place === "work") poses.push({ pos: new THREE.Vector3(0, 1.62, 1.2), look: new THREE.Vector3(-0.3, 1.45, -12), focus: new THREE.Vector3(-0.6, 1.4, -6) });
    else if (s.place === "project") {
      const k = bays[b++];
      const right = new THREE.Vector3(Math.cos(k.rot), 0, -Math.sin(k.rot));
      const pos = k.screen.clone().addScaledVector(k.normal, 5).addScaledVector(right, -0.35).setY(1.72);
      // Look a little left of the screen so it sits right of centre, clear of the label.
      const look = k.screen.clone().addScaledVector(right, -1.15).setY(SCREEN_Y - 0.3);
      poses.push({ pos, look, focus: k.screen.clone().setY(SCREEN_Y - 0.25) });
    } else if (s.place === "about") poses.push({ pos: new THREE.Vector3(0.4, 1.6, aboutZ + 6.6), look: new THREE.Vector3(-0.6, 1.25, aboutZ - 1) });
    else poses.push({ pos: new THREE.Vector3(0, 1.7, endZ + 8.2), look: new THREE.Vector3(-0.5, 1.75, endZ) });
  }
  const from: Pose = { pos: new THREE.Vector3(0, 2.7, 17), look: new THREE.Vector3(0, 2.1, -24) };
  const origin = new THREE.Vector3(0, 0, 11);
  return { bays, columns, aboutZ, endZ, poses, from, origin, half, height, length: HALL.back - endZ };
}

export type GalleryPlan = ReturnType<typeof galleryPlan>;
