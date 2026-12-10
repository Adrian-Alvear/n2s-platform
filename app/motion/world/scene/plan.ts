import * as THREE from "three";
import type { WorldStop } from "../stops";

/**
 * The island's plan. Pure data: where each place stands, the road the robot
 * walks, and the hex tiles the ground is made of. x runs left → right as the
 * camera sees it, z toward the camera; the camera's azimuth never changes,
 * so every screen and sign faces +z.
 */

/** Deterministic pseudo-random in [0, 1). */
export function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export const KIOSK_GAP = 1.75;
const KIOSK_X0 = -2.6;
const KIOSK_Z = -1.0;

/** Where the robot stands at each stop, and what the place is built around. */
export type StopSpot = {
  /** The robot's spot on the road. */
  at: THREE.Vector3;
  /** The thing the camera frames when the robot is here. */
  focus: THREE.Vector3;
  /** Camera position relative to `focus`. */
  view: THREE.Vector3;
};

export type Plan = {
  spots: StopSpot[];
  /** Kiosk (screen) positions, one per project stop, in stop order. */
  kiosks: THREE.Vector3[];
  road: THREE.CatmullRomCurve3;
  /** Distance along the road of each stop. */
  stopDist: number[];
  roadLength: number;
  places: {
    intro: THREE.Vector3;
    gate: THREE.Vector3;
    about: THREE.Vector3;
    contact: THREE.Vector3;
  };
  /** Truck lane behind the kiosks. */
  truckFrom: THREE.Vector3;
  truckTo: THREE.Vector3;
};

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export function makePlan(stops: WorldStop[]): Plan {
  const nProjects = stops.filter((s) => s.place === "project").length;
  const lastKioskX = KIOSK_X0 + (nProjects - 1) * KIOSK_GAP;

  const places = {
    intro: v(-9.2, 0, 1.2),
    gate: v(-5.4, 0, 0.6),
    about: v(lastKioskX + 3.6, 0, 1.6),
    contact: v(lastKioskX - 0.4, 0, 5.0),
  };

  const kiosks: THREE.Vector3[] = [];
  const spots: StopSpot[] = [];
  let k = 0;
  for (const s of stops) {
    if (s.place === "intro") {
      spots.push({ at: v(-8.0, 0, 2.4), focus: v(-8.7, 1.1, 1.4), view: v(0.8, 2.9, 7.8) });
    } else if (s.place === "work") {
      const mid = (KIOSK_X0 + lastKioskX) / 2;
      spots.push({ at: v(-4.6, 0, 1.4), focus: v(Math.min(mid - 2.6, -0.6), 0.9, KIOSK_Z - 0.8), view: v(-0.6, 5.6, 11.5) });
    } else if (s.place === "project") {
      const x = KIOSK_X0 + k * KIOSK_GAP;
      const kz = KIOSK_Z - 1.8 + Math.sin(k * 1.3) * 0.15;
      kiosks.push(v(x, 0, kz));
      spots.push({ at: v(x - 0.85, 0, KIOSK_Z + 0.15), focus: v(x - 0.55, 1.05, kz + 0.5), view: v(0.2, 2.1, 6.0) });
      k++;
    } else if (s.place === "about") {
      spots.push({ at: v(places.about.x - 1.3, 0, places.about.z + 1.1), focus: v(places.about.x - 0.2, 0.9, places.about.z), view: v(-0.4, 2.6, 6.8) });
    } else {
      spots.push({ at: v(places.contact.x + 1.2, 0, places.contact.z + 0.4), focus: v(places.contact.x + 0.3, 1.2, places.contact.z - 0.3), view: v(0.5, 2.6, 7.6) });
    }
  }

  // The road: through every stop in order, with a few bends between.
  const pts: THREE.Vector3[] = [];
  const stopIdx: number[] = [];
  spots.forEach((sp, i) => {
    const prev = pts[pts.length - 1];
    if (prev) {
      const gap = prev.distanceTo(sp.at);
      if (gap > 2.6) {
        // A soft bend: a midpoint pushed sideways.
        const mid = prev.clone().lerp(sp.at, 0.5);
        mid.z += (i % 2 ? 0.7 : -0.5) * Math.min(1, gap / 5);
        pts.push(mid);
      }
    }
    stopIdx.push(pts.length);
    pts.push(sp.at.clone());
  });
  const road = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.5);
  const lengths = road.getLengths(pts.length * 60);
  const roadLength = lengths[lengths.length - 1] ?? 1;
  const stopDist = stopIdx.map((i) => {
    const t = i / (pts.length - 1);
    return lengths[Math.round(t * (lengths.length - 1))] ?? 0;
  });

  return {
    spots,
    kiosks,
    road,
    stopDist,
    roadLength,
    places,
    // The truck lane runs between the road and the kiosks, so the delivery
    // is in plain view.
    truckFrom: v(lastKioskX + 9, 0, KIOSK_Z - 0.62),
    truckTo: v(-17, 0, KIOSK_Z - 0.62),
  };
}

/** A point on the road at distance d. */
export function roadAt(plan: Plan, d: number, out = new THREE.Vector3()) {
  const u = THREE.MathUtils.clamp(d / plan.roadLength, 0, 1);
  return plan.road.getPointAt(u, out);
}
export function roadTangent(plan: Plan, d: number, out = new THREE.Vector3()) {
  const u = THREE.MathUtils.clamp(d / plan.roadLength, 0, 1);
  return plan.road.getTangentAt(u, out);
}

/* ---------------- the ground: hex tiles ---------------- */

export const HEX = 0.62; // centre to corner
export type Tile = {
  x: number;
  z: number;
  /** Top height. */
  y: number;
  kind: "ground" | "road" | "plaza" | "rim";
  /** Entrance order, 0 (centre, first) → 1 (edge, last). */
  order: number;
};

export function makeTiles(plan: Plan, light = false): Tile[] {
  const w = Math.sqrt(3) * HEX;
  const h = 1.5 * HEX;
  const pts = plan.road.getSpacedPoints(400);
  const allPlaces = [...plan.spots.map((s) => s.at), ...Object.values(plan.places), ...plan.kiosks];
  const minX = -13;
  const maxX = plan.places.about.x + 3.5;
  const cx = (minX + maxX) / 2;
  const rx = (maxX - minX) / 2;
  const cz = 0.6;
  const rz = light ? 6.2 : 7.0;
  const tiles: Tile[] = [];
  for (let r = -Math.ceil(rz / h) - 1; r <= Math.ceil(rz / h) + 1; r++) {
    for (let q = -Math.ceil(rx / w) - 2; q <= Math.ceil(rx / w) + 2; q++) {
      const x = cx + q * w + (r & 1 ? w / 2 : 0);
      const z = cz + r * h;
      const seed = (q + 101) * 733 + (r + 57) * 19;
      const e = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
      const edge = 1 + (hash(seed) - 0.5) * 0.18;
      if (e > edge) continue;
      let dRoad = Infinity;
      for (const p of pts) dRoad = Math.min(dRoad, (p.x - x) ** 2 + (p.z - z) ** 2);
      let dPlace = Infinity;
      for (const p of allPlaces) dPlace = Math.min(dPlace, (p.x - x) ** 2 + (p.z - z) ** 2);
      const kind: Tile["kind"] =
        e > edge * 0.82 ? "rim" : dRoad < 0.36 ? "road" : dPlace < 1.4 ? "plaza" : "ground";
      const y =
        kind === "rim" ? -0.12 - hash(seed + 3) * 0.2 : kind === "road" || kind === "plaza" ? 0 : (hash(seed + 5) - 0.3) * 0.09;
      tiles.push({ x, z, y, kind, order: Math.min(1, Math.sqrt(e) * 0.85 + hash(seed + 9) * 0.15) });
    }
  }
  return tiles;
}
