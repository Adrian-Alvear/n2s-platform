import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FLOOR_LAMP_KINDS, NO_DECOR, type Decor, type FloorLampKind } from "./room-options";

export { FLOOR_LAMP_KINDS, NO_DECOR, type Decor, type FloorLampKind };

/**
 * The studio corner, built from primitives and lit once, on the CPU.
 *
 * Every piece is a box, plane or cylinder, flattened to non-indexed faces
 * (the low-poly facets). Lighting is baked per vertex, but as separate
 * channels rather than one colour, so the scene can relight itself without
 * a single realtime light:
 *
 *   aL1 = (sky, ao, lamp)   hemisphere weight, occlusion, desk-lamp term
 *   aL2 = (win, glow, emit) window light (incl. the sunlit patch), screen
 *                           glow, emissive (>0 constant, <0 follows the lamp)
 *   aId                     which object a vertex belongs to (hover, pane)
 *   aTex                    surface detail: 0 none, else material * 3 + axis
 *                           (1 wood, 2 plaster, 3 floor, 4 oak slat, 5 oak
 *                           plank (v9); axis of the face
 *                           normal, 0 x, 1 y, 2 z), sampled in world space
 *
 * room-material.ts mixes them with uniforms: the time of day sets the sky
 * and window colours, the lamp switch scales its channel, hover lifts one
 * object. One program for the whole room.
 *
 * Room v3 ("premium"): a quieter palette with one warm accent, softer lamp
 * falloff, contact occlusion under everything that stands on something,
 * texture detail on wood and plaster, and fewer stray props. Off, the room
 * is v2 exactly.
 *
 * Units are metres. Floor y = 0, back wall z = BACK, left wall x = LEFT.
 */
export const BACK = -2.1;
export const LEFT = -2.3;
const DESK_TOP = 0.75;
const DESK_Z = -1.72;
/** v7: the desk keyboard (a 65 % board, 16 units wide): its centre on the
 *  desk, the top of its plate (where the caps stand), one key unit. */
export const KEYBOARD = { x: 0.05, z: -1.66, y: DESK_TOP + 0.016, unit: 0.0195 } as const;
const SHELF_LOW = 1.25;
const SHELF_HIGH = 1.65;
const SHELF_Z = BACK + 0.12;

/** The monitor's screen: centre, size (world units) and facing (+z). */
export const SCREEN = {
  // v7: 5 cm lower, so from the chair the keyboard shows below it.
  center: new THREE.Vector3(0.05, 1.08, -1.795),
  width: 0.64,
  height: 0.4,
} as const;

/** v7: the desk lamp is a stack of three ribbed, puffy tiers on a small
 *  round base; the bulb is in the middle tier. */
export const DESK_LAMP = { x: -0.56, z: -1.72, base: 0.75 } as const;
export const LAMP_BULB = new THREE.Vector3(DESK_LAMP.x, 0.93, DESK_LAMP.z);
/** The window, in the left wall: centre (z, y) and size (along z, y). */
export const WINDOW = { z: -1.0, y: 1.6, w: 0.95, h: 1.15 } as const;
/** Sunlight through the window, travelling into the room. */
const SUN_DIR = new THREE.Vector3(1, -1.1, -0.2).normalize();

/** Object ids (aId). Books are BOOK + project index, project objects
 *  THING + project index. */
export const ID = {
  room: 0,
  monitor: 1,
  lamp: 2,
  poster: 3,
  notepad: 4,
  figure: 5,
  whiteboard: 6,
  chair: 7,
  blind: 8,
  pane: 9,
  book: 10,
  thing: 20,
  lightSwitch: 30,
  record: 31,
  drawer: 32,
  /** v5: the practical lights. */
  pendants: 33,
  floorLamp: 34,
  track: 35,
  led: 36,
} as const;

/**
 * Room v5, "warm": the room lit only by practical lights, as in Adrian's
 * two evening references — a floor lamp with a fabric shade washing the
 * corner up and down, three Edison wire-cage pendants over the display
 * table, small black track spots grazing the back wall, a soft rug, warm
 * taupe walls, a dark wood floor with a sheen. These lights are not baked:
 * room-material.ts lights every surface with them per pixel (cones, a
 * falloff, the two table tops as shadow casters), so their washes stay
 * crisp on the walls and each one switches without a rebake.
 */
export const CEILING = 2.45;
/** The floor lamp, in the back-left corner between the shelves and the window. */
/** v6: a mushroom floor lamp (amber opal glass dome) in the back-left
 *  corner, clear of the shelves; `shade` is the dome's rim height. */
export const FLOOR_LAMP = { x: -2.12, z: -0.05, shade: 1.36, r: 0.17 } as const;
export const FLOOR_LAMP_BULB = new THREE.Vector3(FLOOR_LAMP.x, FLOOR_LAMP.shade + 0.05, FLOOR_LAMP.z);

/** v8: the standing lamp left of the window comes in three kinds (a Dev
 *  panel choice): the v6 mushroom, a "globe pole" (a floor-to-ceiling
 *  tension pole holding an opal globe in a brass ring) and an "arc" (a
 *  chrome arc from a heavy base, over to a glowing orange dome). */
/** The globe hangs off the pole into the room, a little away from the
 *  window: from the wide view it stands clear of the frame and in shot. */
export const GLOBE = { x: FLOOR_LAMP.x + 0.15, y: 1.22, z: FLOOR_LAMP.z + 0.05, r: 0.15 } as const;
export const ARC = { baseX: FLOOR_LAMP.x + 0.04, x: -1.5, y: 1.62, z: FLOOR_LAMP.z, r: 0.22 } as const;
/** Where each kind's light sits; how much of it goes down (1) or all round (0);
 *  its colour and strength; its glow (halo) and the spot to name it by. */
export function floorLampRig(kind: FloorLampKind) {
  if (kind === "globe")
    return { bulb: new THREE.Vector3(GLOBE.x, GLOBE.y, GLOBE.z), down: 0, color: "#ffc68a", power: 1.8, halo: 0.95, haloColor: "#ffe0b8", spot: new THREE.Vector3(GLOBE.x, GLOBE.y, GLOBE.z) };
  if (kind === "arc")
    return { bulb: new THREE.Vector3(ARC.x, ARC.y - 0.1, ARC.z), down: 1.4, color: "#ff8a30", power: 2.4, halo: 0.85, haloColor: "#ff9440", spot: new THREE.Vector3(ARC.x, ARC.y + 0.05, ARC.z) };
  return { bulb: FLOOR_LAMP_BULB.clone(), down: 1, color: "#ff9e45", power: 2.0, halo: 0.95, haloColor: "#ffad5c", spot: FLOOR_LAMP_BULB.clone().add(new THREE.Vector3(0, 0.05, 0)) };
}
/** The Edison pendants: bulb centres, by the window (v6), at three heights. */
export const PENDANTS = [
  new THREE.Vector3(-1.9, 1.66, -1.2),
  new THREE.Vector3(-1.7, 1.44, -0.96),
  new THREE.Vector3(-1.94, 1.82, -0.72),
] as const;
/** v6: an LED strip on the desk's back edge, washing the wall behind the
 *  monitor in a slow, muted colour drift. */
export const LED = { x0: -0.78, x1: 0.78, y: 0.757, z: -2.083 } as const;
/** The track: a bar on the ceiling; each spot's head and what it aims at. */
export const TRACK_Z = -1.62;
export const TRACK_SPOTS = [
  { at: new THREE.Vector3(-1.45, CEILING - 0.13, TRACK_Z), aim: new THREE.Vector3(-1.45, 1.35, BACK) },
  { at: new THREE.Vector3(0.08, CEILING - 0.13, TRACK_Z), aim: new THREE.Vector3(0.08, 1.75, BACK) },
  { at: new THREE.Vector3(0.95, CEILING - 0.13, TRACK_Z), aim: new THREE.Vector3(0.95, 1.6, BACK) },
] as const;

/** The night table beside the desk (v4): the project objects' display. */
export const NIGHT_TABLE = { x: 1.25, z: -1.66, top: 0.62, w: 0.54, d: 0.4 } as const;
/** Its own small warm light: a picture light on the wall above it. */
export const SIDE_LIGHT = new THREE.Vector3(NIGHT_TABLE.x, 1.05, BACK + 0.2);
/** The chair's post, on the floor (it spins about this). */
export const CHAIR_AT = new THREE.Vector3(-0.05, 0, -1.02);
/** The roller blind: the top of its sheet, in the window. */
export const BLIND_TOP = WINDOW.y + WINDOW.h / 2 + 0.02;
/** The drawer, at the desk's front right; it slides out along +z. */
export const DRAWER = { x: 0.52, y: DESK_TOP - 0.075, z: DESK_Z + 0.36 } as const;
/** The record player's spindle, on the desk's back right. */
export const RECORD_AT = new THREE.Vector3(0.66, DESK_TOP + 0.04, DESK_Z - 0.2);
/** The light switch, on the back wall right of the poster. */
export const SWITCH_AT = new THREE.Vector3(1.45, 1.22, BACK + 0.012);

/** The whiteboard of the week, on the back wall above the desk. */
export const WHITEBOARD = { x: 0.08, y: 1.9, z: BACK + 0.03, w: 0.78, h: 0.5 } as const;

/** Points the camera, cursor and tests use. */
export const SPOTS = {
  lamp: LAMP_BULB.clone().add(new THREE.Vector3(0.01, 0.07, 0)), // the shade
  poster: new THREE.Vector3(0.95, 1.75, BACK + 0.04),
  notepad: new THREE.Vector3(0.5, DESK_TOP + 0.01, DESK_Z + 0.12),
  shelf: new THREE.Vector3(-1.62, 1.38, BACK + 0.12),
  whiteboard: new THREE.Vector3(WHITEBOARD.x, WHITEBOARD.y, WHITEBOARD.z + 0.02),
  chair: new THREE.Vector3(0.12, 0.74, -0.84), // the back
  blind: new THREE.Vector3(LEFT + 0.04, WINDOW.y + 0.3, WINDOW.z),
  switch: SWITCH_AT.clone().add(new THREE.Vector3(0, 0, 0.01)),
  record: RECORD_AT.clone(),
  drawer: new THREE.Vector3(DRAWER.x, DRAWER.y, DRAWER.z + 0.01),
  table: new THREE.Vector3(NIGHT_TABLE.x, NIGHT_TABLE.top + 0.05, NIGHT_TABLE.z),
  pendants: PENDANTS[1].clone(),
  floorLamp: FLOOR_LAMP_BULB.clone().add(new THREE.Vector3(0, 0.05, 0)),
  track: TRACK_SPOTS[1].at.clone(),
  led: new THREE.Vector3(0.6, LED.y + 0.04, LED.z + 0.01),
} as const;

export type Look = { premium: boolean; warm?: boolean };
const V2: Look = { premium: false };

/** Dark studio palette (app/motion L1): near-black warm, off-white, one
 *  muted accent. Albedos stay close to that range on purpose. */
const C2 = {
  wall: "#47433c",
  wallLeft: "#403c36",
  floor: "#2a2621",
  rug: "#4a3d30",
  desk: "#6b6254",
  deskLeg: "#2f2c28",
  chair: "#4a453e",
  chairMetal: "#8a857c",
  bezel: "#1a1917",
  screen: "#0e0e0c",
  lamp: "#c9a46e",
  bulb: "#fff1d2",
  shelf: "#5a5246",
  books: ["#ece8df", "#a39e93", "#c9a46e", "#d9d3c7", "#7d776c", "#b8935f", "#e4dfd4"],
  pot: "#d9d3c7",
  leaf: "#6d6c5e",
  frame: "#ece8df",
  print: "#1f1e1b",
  notepad: "#ece8df",
  pen: "#c9a46e",
  sill: "#d9d3c7",
  board: "#e9e5dc",
  object: "#d9d3c7",
  objectDark: "#2b2925",
  glass: "#cdd3d4",
};
type Palette = typeof C2;
/** v3: warm greys, one accent (the lamp's brass, used sparingly). */
const C3: Palette = {
  ...C2,
  wall: "#4f4b45",
  wallLeft: "#47433e",
  floor: "#2a2621",
  rug: "#35312c",
  desk: "#5e5244",
  deskLeg: "#252320",
  chair: "#2f2d2a",
  chairMetal: "#77736c",
  shelf: "#4d453b",
  books: ["#d9d3c7", "#8f8a80", "#c9a46e", "#bdb7ab", "#6f6a62", "#a7a196", "#cfc9bd"],
  pot: "#bdb7ab",
  leaf: "#55554b",
  frame: "#2b2925",
  print: "#4a4640",
  sill: "#77726a",
  board: "#aca79e",
  object: "#cfc9bd",
};
/** v5: warm taupe walls, a dark warm wood floor, a soft rug. */
const C5: Palette = {
  ...C3,
  wall: "#8a7a67",
  wallLeft: "#807160",
  floor: "#3a2a1e",
  rug: "#7b6a56",
  sill: "#6f6356",
  frame: "#2b2620",
};
const palette = (look: Look) => (look.warm ? C5 : look.premium ? C3 : C2);

/** `face`: bake the light once per face, at its centre (v9: leaves and
 *  stems, too small for the light to change across them; a third of the
 *  work at load). */
type Part = { g: THREE.BufferGeometry; color: string; emit?: number; id?: number; tex?: number; face?: boolean };

function place(g: THREE.BufferGeometry, [x, y, z]: [number, number, number], rot?: [number, number, number]) {
  if (rot) {
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
  }
  g.translate(x, y, z);
  return g;
}

type Opts = { seg?: [number, number, number]; rot?: [number, number, number]; emit?: number; id?: number; tex?: number };
const box = (w: number, h: number, d: number, at: [number, number, number], color: string, o: Opts = {}): Part => ({
  g: place(new THREE.BoxGeometry(w, h, d, ...(o.seg ?? [1, 1, 1])), at, o.rot),
  color,
  emit: o.emit,
  id: o.id,
  tex: o.tex,
});

const cyl = (
  rTop: number,
  rBottom: number,
  h: number,
  at: [number, number, number],
  color: string,
  o: { seg?: number; rot?: [number, number, number]; emit?: number; id?: number } = {},
): Part => ({
  g: place(new THREE.CylinderGeometry(rTop, rBottom, h, o.seg ?? 10), at, o.rot),
  color,
  emit: o.emit,
  id: o.id,
});

/** A square rod from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, t: number, color: string, id?: number): Part {
  const dir = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.BoxGeometry(t, dir.length(), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return { g, color, id };
}

/** Texture codes (material; the axis is added at bake time). */
const WOOD = 1;
const PLASTER = 2;
const FLOOR = 3;
/** v9: oak slats and oak planks (patterned in the shader, room-material.ts). */
const SLAT = 4;
const PLANK = 5;


/** v9: the oak slat wall on the window wall. Slat i spans z from
 *  z0 + i * pitch to that plus width; the shader shades each one. */
export const SLATS = { z0: BACK + 0.008, z1: 0.65, pitch: 0.068, width: 0.044, depth: 0.026 } as const;
const OAK = "#9c7550";
const OAK_TRIM = "#7f5d3d";
const SLAT_GAP = "#1a1511";
/** The window casing's outer edge: slats stop there. */
const CASING = 0.05;

function slatParts(): Part[] {
  const { z: wz, y: wy, w: ww, h: wh } = WINDOW;
  const f = 0.05;
  const z0 = wz - ww / 2 - f - CASING;
  const z1 = wz + ww / 2 + f + CASING;
  const y0 = wy - wh / 2 - f - CASING;
  const y1 = wy + wh / 2 + f + CASING;
  const x = LEFT + 0.004 + SLATS.depth / 2;
  const p: Part[] = [];
  // The slats, cut by the window casing.
  const slat = (zc: number, yA: number, yB: number) =>
    p.push(box(SLATS.depth, yB - yA, SLATS.width, [x, (yA + yB) / 2, zc], OAK, { seg: [1, Math.max(2, Math.round((yB - yA) / 0.3)), 1], tex: SLAT }));
  for (let za = SLATS.z0; za + SLATS.width <= SLATS.z1; za += SLATS.pitch) {
    const zc = za + SLATS.width / 2;
    if (za + SLATS.width > z0 && za < z1) {
      slat(zc, 0, y0);
      slat(zc, y1, CEILING);
    } else slat(zc, 0, CEILING);
  }
  // The dark gaps: a backing just off the wall, around the opening (after
  // the slats, so the depth test skips what they cover).
  const back = (zA: number, zB: number, yA: number, yB: number) =>
    p.push({
      g: place(new THREE.PlaneGeometry(zB - zA, yB - yA, Math.max(1, Math.round((zB - zA) / 0.25)), Math.max(1, Math.round((yB - yA) / 0.25))), [LEFT + 0.003, (yA + yB) / 2, (zA + zB) / 2], [0, Math.PI / 2, 0]),
      color: SLAT_GAP,
    });
  back(BACK, z0, 0, CEILING);
  back(z1, SLATS.z1, 0, CEILING);
  back(z0, z1, 0, y0);
  back(z0, z1, y1, CEILING);
  // The casing: a flat oak frame round the opening, proud of the slats.
  const d = SLATS.depth + 0.012;
  const cx = LEFT + 0.004 + d / 2;
  p.push(box(d, CASING, z1 - z0, [cx, y1 - CASING / 2, (z0 + z1) / 2], OAK_TRIM, { tex: WOOD }));
  p.push(box(d, CASING, z1 - z0, [cx, y0 + CASING / 2, (z0 + z1) / 2], OAK_TRIM, { tex: WOOD }));
  p.push(box(d, y1 - y0 - 2 * CASING, CASING, [cx, wy, z0 + CASING / 2], OAK_TRIM, { tex: WOOD }));
  p.push(box(d, y1 - y0 - 2 * CASING, CASING, [cx, wy, z1 - CASING / 2], OAK_TRIM, { tex: WOOD }));
  return p;
}

// --- v9: plants -------------------------------------------------------------
/** A small seeded random, so the plants grow the same every visit. */
function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const UP = new THREE.Vector3(0, 1, 0);
/** A small flat leaf: a two-sided diamond (4 triangles), for leaves too
 *  small to show a fold. */
function smallLeaf(base: THREE.Vector3, dir: THREE.Vector3, len: number, wid: number, roll: number) {
  const y = dir.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, UP);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize().applyAxisAngle(y, roll);
  const at = (u: number, t: number) => base.clone().addScaledVector(x, u * wid).addScaledVector(y, t * len);
  const pts = [at(0, 0), at(-1, 0.4), at(1, 0.4), at(0, 1)];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap((v) => [v.x, v.y, v.z]), 3));
  g.setIndex([0, 2, 1, 1, 2, 3, 0, 1, 2, 1, 3, 2]);
  return g;
}
/** A leaf: a two-sided strip along `dir` from `base`, widest a third of the
 *  way up, folded along its midrib (`fold`) and drooping at the tip. */
function leaf(base: THREE.Vector3, dir: THREE.Vector3, len: number, wid: number, o: { fold?: number; droop?: number; roll?: number; seg?: number; heart?: boolean } = {}) {
  const y = dir.clone().normalize();
  const x = new THREE.Vector3().crossVectors(y, UP);
  if (x.lengthSq() < 1e-6) x.set(1, 0, 0);
  x.normalize();
  const z = new THREE.Vector3().crossVectors(x, y).normalize();
  if (o.roll) {
    x.applyAxisAngle(y, o.roll);
    z.applyAxisAngle(y, o.roll);
  }
  const n = o.seg ?? 4;
  const fold = o.fold ?? 0.3;
  const droop = o.droop ?? 0;
  const pos: number[] = [];
  const at = (u: number, t: number) => {
    const shape = o.heart ? Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 0.6 * (1 - 0.35 * t) : Math.sin(Math.PI * t) ** 0.8;
    const w = wid * Math.max(0.03, shape);
    const q = base
      .clone()
      .addScaledVector(x, u * w)
      .addScaledVector(y, t * len)
      .addScaledVector(z, fold * Math.abs(u) * w - droop * t * t * len);
    pos.push(q.x, q.y, q.z);
  };
  // Columns: left edge, midrib, right edge; rows along the leaf.
  for (let i = 0; i <= n; i++) for (const u of [-1, 0, 1]) at(u, i / n);
  const idx: number[] = [];
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 2; c++) {
      const a = i * 3 + c;
      const b = a + 1;
      const d = a + 3;
      const e = a + 4;
      idx.push(a, b, e, a, e, d); // the top
      idx.push(a, e, b, a, d, e); // the underside
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
/** Many small leaves as a few parts: merged by colour, before the bake
 *  (each part costs a little on its own; hundreds of them add up). */
function byColor(parts: Part[]): Part[] {
  const groups = new Map<string, THREE.BufferGeometry[]>();
  for (const p of parts) groups.set(p.color, [...(groups.get(p.color) ?? []), p.g]);
  return [...groups].map(([color, gs]) => {
    const g = mergeGeometries(gs)!;
    gs.forEach((x) => x.dispose());
    return { g, color, face: true };
  });
}
const tube = (pts: THREE.Vector3[], r: number, color: string, seg = 6, radial = 5): Part => ({
  g: new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, radial, false),
  color,
  face: true,
});

/** An olive tree in a terracotta pot: a short gnarled trunk that forks
 *  into a few branches, and a loose, silvery canopy of narrow leaves. */
export const OLIVE = { x: -1.9, z: -0.74, pot: 0.3 } as const;
function oliveParts(): Part[] {
  const rnd = seeded(7);
  const { x, z, pot } = OLIVE;
  const p: Part[] = [
    cyl(0.15, 0.112, pot, [x, pot / 2, z], "#8f5c45", { seg: 18 }),
    cyl(0.158, 0.158, 0.035, [x, pot - 0.0175, z], "#9b664d", { seg: 18 }),
    cyl(0.14, 0.14, 0.006, [x, pot + 0.002, z], "#2a2019", { seg: 16 }),
  ];
  const bark = "#5e5046";
  const fork = new THREE.Vector3(x + 0.015, 0.62, z);
  p.push(tube([new THREE.Vector3(x, pot, z), new THREE.Vector3(x + 0.03, 0.42, z - 0.02), new THREE.Vector3(x - 0.01, 0.53, z + 0.015), fork], 0.022, bark, 10));
  // Branches out to the canopy's clusters.
  const clusters = [
    new THREE.Vector3(x + 0.07, 1.12, z - 0.1),
    new THREE.Vector3(x - 0.04, 1.02, z + 0.14),
    new THREE.Vector3(x + 0.13, 0.96, z + 0.06),
    new THREE.Vector3(x - 0.01, 1.18, z + 0.03),
    new THREE.Vector3(x + 0.03, 0.9, z - 0.18),
    new THREE.Vector3(x + 0.1, 1.06, z + 0.17),
  ];
  const leaves = ["#4c6a42", "#5f7d50", "#3e5a37", "#74906a"];
  const foliage: Part[] = [];
  for (const c of clusters) {
    const mid = fork.clone().lerp(c, 0.45).add(new THREE.Vector3((rnd() - 0.5) * 0.04, 0.02, (rnd() - 0.5) * 0.04));
    p.push(tube([fork, mid, c], 0.009, bark, 6, 4));
    for (let i = 0; i < 46; i++) {
      // Leaves on twigs round the cluster, pointing out and a little up.
      const off = new THREE.Vector3(rnd() - 0.5, (rnd() - 0.5) * 0.75, rnd() - 0.5).multiplyScalar(0.23);
      const at = c.clone().add(off);
      const dir = off.clone().normalize().add(new THREE.Vector3(0, 0.3, 0)).add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.9));
      foliage.push({ g: smallLeaf(at, dir, 0.055 + rnd() * 0.025, 0.011, rnd() * 3), color: leaves[i % leaves.length]! });
    }
  }
  return [...p, ...byColor(foliage)];
}

/** A tall leafy plant in the corner: big paddle leaves on long stems, from
 *  a dark ceramic planter, kept to the corner side of the shelves. */
export const TALL_PLANT = { x: -2.08, z: -1.9 } as const;
function tallPlantParts(): Part[] {
  const rnd = seeded(11);
  const { x, z } = TALL_PLANT;
  const h = 0.38;
  const p: Part[] = [
    cyl(0.13, 0.11, h, [x, h / 2, z], "#2c2925", { seg: 18 }),
    cyl(0.118, 0.118, 0.006, [x, h + 0.002, z], "#231b14", { seg: 14 }),
  ];
  const greens = ["#4b6a40", "#587a4a", "#42603a", "#5f8150"];
  const n = 9;
  for (let i = 0; i < n; i++) {
    // Fan out into the room (+x, +z), never back into the corner.
    const a = 0.15 + (i / (n - 1)) * 1.3 + (rnd() - 0.5) * 0.2;
    const lean = 0.12 + rnd() * 0.22;
    const top = 0.95 + rnd() * 0.5;
    const out = new THREE.Vector3(Math.sin(a) * 0.55, 0, Math.cos(a));
    const s0 = new THREE.Vector3(x + (rnd() - 0.5) * 0.05, h - 0.01, z + (rnd() - 0.5) * 0.05);
    const s1 = s0.clone().addScaledVector(out, lean * (top - h)).setY(top);
    p.push(tube([s0, s0.clone().lerp(s1, 0.5).addScaledVector(out, -0.02), s1], 0.006, "#4a5a35", 6, 4));
    const dir = out.clone().multiplyScalar(0.55 + rnd() * 0.3).add(new THREE.Vector3(0, 1, 0));
    p.push({ g: leaf(s1, dir, 0.36 + rnd() * 0.14, 0.075 + rnd() * 0.02, { seg: 6, fold: 0.32, droop: 0.25 + rnd() * 0.2, roll: (rnd() - 0.5) * 0.6 }), color: greens[i % greens.length]!, face: true });
  }
  return p;
}

/** A trailing pothos on the upper shelf: a mound of heart-shaped leaves and
 *  vines spilling over the shelf's edge. */
function trailingParts(potX: number): Part[] {
  const rnd = seeded(3);
  const z = SHELF_Z;
  const y = SHELF_HIGH + 0.015;
  const p: Part[] = [cyl(0.06, 0.048, 0.085, [potX, y + 0.0425, z], "#d8d0c2", { seg: 16 }), cyl(0.052, 0.052, 0.006, [potX, y + 0.087, z], "#2b2119", { seg: 12 })];
  const greens = ["#5b8040", "#6f9450", "#4e7037", "#7d9d58"];
  const top = new THREE.Vector3(potX, y + 0.085, z);
  const foliage: Part[] = [];
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2;
    const dir = new THREE.Vector3(Math.cos(a), 0.7 + rnd() * 0.6, Math.sin(a));
    foliage.push({ g: leaf(top.clone().add(new THREE.Vector3(Math.cos(a) * 0.02, 0, Math.sin(a) * 0.02)), dir, 0.05 + rnd() * 0.015, 0.024, { seg: 3, heart: true, fold: 0.25, droop: 0.4, roll: (rnd() - 0.5) * 0.8 }), color: greens[i % greens.length]! });
  }
  // Vines: over the front edge, down past the lower shelf's empty end.
  const edge = SHELF_Z + 0.13;
  const vines = [
    { dx: -0.05, len: 0.5 },
    { dx: 0.0, len: 0.34 },
    { dx: 0.04, len: 0.6 },
    { dx: 0.07, len: 0.26 },
  ];
  for (const v of vines) {
    const pts = [
      new THREE.Vector3(potX + v.dx * 0.4, y + 0.08, z + 0.03),
      new THREE.Vector3(potX + v.dx * 0.8, y + 0.04, edge),
      new THREE.Vector3(potX + v.dx, y - v.len * 0.45, edge + 0.025),
      new THREE.Vector3(potX + v.dx * 1.2, y - v.len, edge + 0.012),
    ];
    const curve = new THREE.CatmullRomCurve3(pts);
    p.push({ g: new THREE.TubeGeometry(curve, 10, 0.0022, 3, false), color: "#4a6a33", face: true });
    const k = Math.round(v.len / 0.045);
    for (let j = 1; j <= k; j++) {
      const t = 0.15 + (j / k) * 0.85;
      const at = curve.getPoint(t);
      const side = j % 2 ? 1 : -1;
      const dir = new THREE.Vector3(side * 0.8, -0.6 - rnd() * 0.4, 0.5);
      foliage.push({ g: leaf(at, dir, 0.038 + rnd() * 0.014, 0.02, { seg: 3, heart: true, fold: 0.25, droop: 0.2, roll: side * 0.5 }), color: greens[(j + 1) % greens.length]! });
    }
  }
  return [...p, ...byColor(foliage)];
}

function roomParts(look: Look, potX: number, table: boolean, decor: Decor = NO_DECOR): Part[] {
  const C = palette(look);
  const p: Part[] = [];
  const v9 = look.warm ? decor : NO_DECOR;
  // v9: the slat wall first: it hides the left wall, and drawn first the
  // depth test skips the wall's pixels behind it (less overdraw).
  if (v9.slats) p.push(...slatParts());
  // Shell: floor, back wall, left wall. Subdivided so the baked light pools,
  // the window patch and the corner shadows have vertices to live on.
  // v9: the floor can be light oak planks (seams and grain from the shader).
  p.push({ g: place(new THREE.PlaneGeometry(6, 6, 40, 40), [0.4, 0, 0.6], [-Math.PI / 2, 0, 0]), color: v9.planks ? "#86694d" : C.floor, tex: v9.planks ? PLANK : FLOOR });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 36, 26), [0.4, 2.2, BACK]), color: C.wall, tex: PLASTER });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 36, 26), [LEFT, 2.2, 0.6], [0, Math.PI / 2, 0]), color: C.wallLeft, tex: PLASTER });
  if (look.warm) {
    // A soft rug with a darker border, and a ceiling for the lights to hang from.
    p.push(box(2.3, 0.012, 1.6, [0.1, 0.006, -0.75], "#4f4337", { seg: [12, 1, 8] }));
    p.push(box(2.1, 0.014, 1.4, [0.1, 0.008, -0.75], C.rug, { seg: [14, 1, 10] }));
    p.push({ g: place(new THREE.PlaneGeometry(6, 6, 20, 20), [0.4, CEILING, 0.6], [Math.PI / 2, 0, 0]), color: "#3d342b", tex: PLASTER });
  } else p.push(box(2.2, 0.012, 1.5, [0.1, 0.006, -0.75], C.rug, { seg: [12, 1, 8] }));

  // The window: a pane (coloured by the time of day), a frame, a cross bar
  // and a sill.
  const { z: wz, y: wy, w: ww, h: wh } = WINDOW;
  const wx = LEFT + 0.004;
  p.push({
    g: place(new THREE.PlaneGeometry(ww, wh), [wx, wy, wz], [0, Math.PI / 2, 0]),
    color: C.sill,
    id: ID.pane,
  });
  const f = 0.05;
  p.push(box(0.06, f, ww + 2 * f, [wx + 0.02, wy + wh / 2 + f / 2, wz], C.sill));
  p.push(box(0.06, f, ww + 2 * f, [wx + 0.02, wy - wh / 2 - f / 2, wz], C.sill));
  p.push(box(0.06, wh, f, [wx + 0.02, wy, wz - ww / 2 - f / 2], C.sill));
  p.push(box(0.06, wh, f, [wx + 0.02, wy, wz + ww / 2 + f / 2], C.sill));
  p.push(box(0.03, wh, 0.025, [wx + 0.012, wy, wz], C.sill));
  p.push(box(0.03, 0.025, ww, [wx + 0.012, wy + 0.08, wz], C.sill));
  p.push(box(0.16, 0.03, ww + 0.2, [wx + 0.08, wy - wh / 2 - f - 0.015, wz], C.sill));

  // Desk: a slab top on four square legs, with a modesty panel.
  p.push(box(1.7, 0.045, 0.72, [0, DESK_TOP - 0.022, DESK_Z], C.desk, { seg: [24, 1, 12], tex: WOOD }));
  for (const [x, z] of [
    [-0.8, DESK_Z - 0.31],
    [0.8, DESK_Z - 0.31],
    [-0.8, DESK_Z + 0.31],
    [0.8, DESK_Z + 0.31],
  ] as const) {
    p.push(box(0.045, DESK_TOP - 0.045, 0.045, [x, (DESK_TOP - 0.045) / 2, z], C.deskLeg));
  }
  p.push(box(1.56, 0.32, 0.02, [0, DESK_TOP - 0.22, DESK_Z - 0.3], C.deskLeg));
  // v7: the keyboard's thin aluminium case and its dark plate (the caps are
  // instanced, desk-keyboard.tsx).
  p.push(box(0.338, 0.013, 0.114, [KEYBOARD.x, DESK_TOP + 0.0065, KEYBOARD.z], "#a3a6ab", { seg: [4, 1, 2] }));
  p.push(box(0.324, 0.003, 0.1, [KEYBOARD.x, DESK_TOP + 0.0145, KEYBOARD.z], "#151517"));

  // Shelf on the back wall, left of the desk (the books are their own meshes).
  const sx = -1.45;
  for (const y of [SHELF_LOW, SHELF_HIGH]) p.push(box(0.8, 0.03, 0.24, [sx, y, SHELF_Z], C.shelf, { seg: [8, 1, 2], tex: WOOD }));
  // The shelf plant (at the far end when AXA's terminal stands beside the agents).
  // v9: with the plants on, a trailing pothos; and an olive tree and a tall
  // leafy plant by the window wall.
  if (v9.plants) p.push(...trailingParts(potX), ...oliveParts(), ...tallPlantParts());
  else p.push(cyl(0.065, 0.05, 0.1, [potX, 1.715, SHELF_Z], C.pot, { seg: 12 }));
  for (let i = 0; i < (v9.plants ? 0 : 6); i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(
      cyl(0.0, 0.03, 0.2, [potX + Math.cos(a) * 0.03, 1.84, SHELF_Z + Math.sin(a) * 0.03], C.leaf, {
        seg: 5,
        rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45],
      }),
    );
  }

  // The night table (v4): a slab, four slim legs, a low shelf; and the
  // picture light above it that lights the display.
  if (table) {
    const T = NIGHT_TABLE;
    p.push(box(T.w, 0.03, T.d, [T.x, T.top + 0.015, T.z], C.desk, { seg: [8, 1, 6], tex: WOOD }));
    for (const [dx, dz] of [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ] as const) {
      p.push(box(0.03, T.top, 0.03, [T.x + dx * (T.w / 2 - 0.03), T.top / 2, T.z + dz * (T.d / 2 - 0.03)], C.deskLeg));
    }
    p.push(box(T.w - 0.06, 0.02, T.d - 0.06, [T.x, 0.16, T.z], C.deskLeg));
    const L = SIDE_LIGHT;
    p.push(box(0.06, 0.03, 0.012, [L.x, L.y + 0.03, BACK + 0.006], C.lamp));
    p.push(rod(new THREE.Vector3(L.x, L.y + 0.03, BACK + 0.01), new THREE.Vector3(L.x, L.y + 0.03, L.z - 0.03), 0.008, C.lamp));
    p.push(cyl(0.03, 0.045, 0.05, [L.x, L.y + 0.015, L.z], C.lamp, { seg: 12, rot: [0.5, 0, 0] }));
    p.push(cyl(0.022, 0.022, 0.006, [L.x, L.y - 0.008, L.z + 0.008], C.bulb, { seg: 10, emit: -1, rot: [0.5, 0, 0] }));
  }

  // A floor plant to the right of the desk: a stray prop, gone in v3.
  if (!look.premium && !table) {
    p.push(cyl(0.16, 0.12, 0.34, [1.18, 0.17, -1.72], C.pot, { seg: 14 }));
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const lean = 0.35 + (i % 3) * 0.12;
      p.push(
        cyl(0.0, 0.06, 0.55 + (i % 2) * 0.15, [1.18 + Math.cos(a) * 0.08, 0.6, -1.72 + Math.sin(a) * 0.08], C.leaf, {
          seg: 5,
          rot: [Math.sin(a) * lean, 0, -Math.cos(a) * lean],
        }),
      );
    }
  }
  return p;
}

/** An Edison bulb in a black wire cage, on a cord from the ceiling. */
function pendantParts(): Part[] {
  const id = ID.pendants;
  const black = "#1b1916";
  const p: Part[] = [];
  for (const b of PENDANTS) {
    const r = 0.062;
    const top = b.y + 0.085;
    const bot = b.y - 0.075;
    p.push(rod(new THREE.Vector3(b.x, CEILING, b.z), new THREE.Vector3(b.x, top + 0.03, b.z), 0.005, black, id));
    p.push(cyl(0.035, 0.035, 0.006, [b.x, CEILING - 0.003, b.z], black, { seg: 12, id }));
    p.push(cyl(0.017, 0.017, 0.045, [b.x, top + 0.012, b.z], black, { seg: 10, id }));
    // The cage: six ribs from the cap, out to the waist, in to the foot.
    const ring = (y: number, rr: number) =>
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        return new THREE.Vector3(b.x + Math.cos(a) * rr, y, b.z + Math.sin(a) * rr);
      });
    const capR = ring(top - 0.005, 0.02);
    const hi = ring(b.y + 0.04, r);
    const lo = ring(b.y - 0.035, r);
    const foot = new THREE.Vector3(b.x, bot, b.z);
    for (let i = 0; i < 6; i++) {
      p.push(rod(capR[i]!, hi[i]!, 0.0035, black, id));
      p.push(rod(hi[i]!, lo[i]!, 0.0035, black, id));
      p.push(rod(lo[i]!, foot, 0.0035, black, id));
      p.push(rod(hi[i]!, hi[(i + 1) % 6]!, 0.0035, black, id));
      p.push(rod(lo[i]!, lo[(i + 1) % 6]!, 0.0035, black, id));
    }
    // The bulb: amber glass around a bright filament (emissive, follows the switch).
    const g = new THREE.SphereGeometry(0.036, 12, 9);
    g.scale(1, 1.3, 1);
    p.push({ g: place(g, [b.x, b.y - 0.005, b.z]), color: "#ffb35c", emit: -0.85, id });
    p.push(cyl(0.006, 0.006, 0.05, [b.x, b.y - 0.005, b.z], "#fff0c8", { seg: 6, emit: -1, id }));
  }
  return p;
}

/** The mushroom lamp (v6): a round black base, a thin dark pole, a large
 *  dome of amber opal glass — bright orange-yellow at the crown, darker and
 *  smoked toward the rim — and a small finial on top. The glass glows with
 *  the switch. */
function floorLampParts(kind: FloorLampKind = "mushroom"): Part[] {
  if (kind === "globe") return globeLampParts();
  if (kind === "arc") return arcLampParts();
  const id = ID.floorLamp;
  const { x, z, shade, r } = FLOOR_LAMP;
  const dome = (t0: number, t1: number, color: string, emit: number): Part => {
    const g = new THREE.SphereGeometry(r, 22, 5, 0, Math.PI * 2, t0, t1 - t0);
    g.scale(1, 0.92, 1);
    return { g: place(g, [x, shade, z]), color, emit, id };
  };
  return [
    cyl(0.12, 0.13, 0.02, [x, 0.01, z], "#141312", { seg: 20, id }),
    cyl(0.008, 0.008, shade + 0.1, [x, (shade + 0.1) / 2, z], "#26262a", { seg: 8, id }),
    dome(0, 0.55, "#ffc066", -0.95),
    dome(0.55, 1.05, "#f0912e", -0.85),
    dome(1.05, 1.42, "#b65d1c", -0.6),
    dome(1.42, Math.PI / 2, "#4a2a14", -0.25),
    cyl(r * 1.002, r * 1.002, 0.012, [x, shade + 0.004, z], "#2b1a0e", { seg: 22, id }),
    cyl(0.012, 0.018, 0.035, [x, shade + r * 0.92 + 0.015, z], "#1a1a1c", { seg: 10, id }),
  ];
}

/** v8 "globe pole": a slim floor-to-ceiling tension pole in brushed brass,
 *  floor and ceiling cups, and at about mid-height a large opal-white glass
 *  globe held in a thin brass ring loop off the pole. emit -3 marks the
 *  opal glass for the shader's soft white-warm glow. */
function globeLampParts(): Part[] {
  const id = ID.floorLamp;
  const brass = "#a7834d";
  const { x, z } = FLOOR_LAMP;
  const g = GLOBE;
  // The ring stands in the plane of the pole and the globe.
  const dx = g.x - x;
  const dz = g.z - z;
  const n = Math.hypot(dx, dz);
  const ring = new THREE.TorusGeometry(g.r + 0.018, 0.0055, 6, 56);
  ring.rotateY(-Math.atan2(dz, dx));
  const k = (n - g.r - 0.018) / n;
  const arm = (y: number) => rod(new THREE.Vector3(x, y, z), new THREE.Vector3(x + dx * k, y, z + dz * k), 0.005, brass, id);
  const globe = new THREE.SphereGeometry(g.r, 28, 18);
  return [
    cyl(0.045, 0.05, 0.02, [x, 0.01, z], brass, { seg: 18, id }),
    cyl(0.011, 0.011, CEILING - 0.04, [x, CEILING / 2, z], brass, { seg: 10, id }),
    cyl(0.04, 0.03, 0.025, [x, CEILING - 0.0125, z], brass, { seg: 18, id }),
    { g: place(ring, [g.x, g.y, g.z]), color: brass, id },
    arm(g.y),
    { g: place(globe, [g.x, g.y, g.z]), color: "#f6f1e8", emit: -3, id },
  ];
}

/** v8 "arc": a heavy round base by the wall, a thin polished chrome arc
 *  rising from it and curving over into the room, ending in a large glossy
 *  orange-amber dome that glows orange (emit -2, the amber glass), a warm
 *  disc of light under it. */
function arcLampParts(): Part[] {
  const id = ID.floorLamp;
  const chrome = "#c9ccd1";
  const a = ARC;
  const z = a.z;
  const curve = new THREE.CubicBezierCurve3(
    new THREE.Vector3(a.baseX, 0.06, z),
    new THREE.Vector3(a.baseX, 1.7, z),
    new THREE.Vector3(a.baseX + 0.05, 2.12, z),
    new THREE.Vector3(a.x, a.y + a.r * 0.62, z),
  );
  const tube = new THREE.TubeGeometry(curve, 48, 0.009, 7, false);
  const dome = new THREE.SphereGeometry(a.r, 30, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  dome.scale(1, 0.62, 1);
  const disc = new THREE.CircleGeometry(a.r * 0.82, 24);
  disc.rotateX(Math.PI / 2);
  return [
    cyl(0.17, 0.18, 0.05, [a.baseX, 0.025, z], "#2b2b2e", { seg: 28, id }),
    cyl(0.03, 0.03, 0.03, [a.baseX, 0.06, z], chrome, { seg: 12, id }),
    { g: tube, color: chrome, id },
    { g: place(dome, [a.x, a.y, z]), color: "#f7c487", emit: -2, id },
    cyl(0.025, 0.02, 0.03, [a.x, a.y + a.r * 0.62 + 0.012, z], chrome, { seg: 10, id }),
    { g: place(disc, [a.x, a.y - 0.002, z]), color: "#ffd9a0", emit: -1, id },
  ];
}

/** The LED strip: a thin diffuser line on the desk's back edge. */
function ledParts(): Part[] {
  return [box(LED.x1 - LED.x0, 0.008, 0.012, [(LED.x0 + LED.x1) / 2, LED.y, LED.z], "#f2e6ff", { id: ID.led })];
}

/** The track: a black bar on the ceiling; three small black spot heads,
 *  each on a stem, turned to what it lights. */
function trackParts(): Part[] {
  const id = ID.track;
  const black = "#191715";
  const p: Part[] = [box(2.7, 0.022, 0.03, [-0.25, CEILING - 0.011, TRACK_Z], black, { id })];
  for (const { at, aim } of TRACK_SPOTS) {
    p.push(box(0.012, 0.09, 0.012, [at.x, CEILING - 0.065, at.z], black, { id }));
    const dir = aim.clone().sub(at).normalize();
    const back = at.clone().addScaledVector(dir, -0.045);
    const front = at.clone().addScaledVector(dir, 0.05);
    const g = new THREE.CylinderGeometry(0.03, 0.026, 0.095, 14);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir));
    const mid = back.clone().add(front).multiplyScalar(0.5);
    g.translate(mid.x, mid.y, mid.z);
    p.push({ g, color: black, id });
    const lens = new THREE.CylinderGeometry(0.02, 0.02, 0.004, 12);
    lens.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir));
    const lp = at.clone().addScaledVector(dir, 0.098);
    lens.translate(lp.x, lp.y, lp.z);
    p.push({ g: lens, color: "#fff0d0", emit: -1, id });
  }
  return p;
}

/** The whiteboard: a thin frame, the white surface (its writing is a
 *  texture in front of it) and a marker tray. */
function whiteboardParts(look: Look): Part[] {
  const C = palette(look);
  const wb = WHITEBOARD;
  const id = ID.whiteboard;
  return [
    box(wb.w + 0.04, wb.h + 0.04, 0.02, [wb.x, wb.y, BACK + 0.01], C.chairMetal, { id }),
    box(wb.w, wb.h, 0.006, [wb.x, wb.y, BACK + 0.022], C.board, { id }),
    box(0.3, 0.012, 0.03, [wb.x + 0.18, wb.y - wb.h / 2 - 0.03, BACK + 0.03], C.chairMetal, { id }),
    box(0.07, 0.012, 0.014, [wb.x + 0.12, wb.y - wb.h / 2 - 0.018, BACK + 0.035], C.lamp, { id }),
  ];
}

/** v7: the desk lamp, after Adrian's reference — three stacked, rounded,
 *  puffy tiers (like stacked pillows), finely pleated, in a translucent
 *  warm white that glows amber from within, on a small light-grey base.
 *  emit -2 marks the shade for the shader's amber glow (on with the lamp). */
function lampParts(): Part[] {
  const id = ID.lamp;
  const { x, z, base } = DESK_LAMP;
  const p: Part[] = [
    cyl(0.05, 0.056, 0.016, [x, base + 0.008, z], "#c9c9c6", { seg: 24, id }),
    cyl(0.028, 0.04, 0.008, [x, base + 0.02, z], "#d6d6d3", { seg: 20, id }),
    cyl(0.007, 0.007, 0.05, [x, base + 0.045, z], "#b9b9b6", { seg: 8, id }),
  ];
  // Bottom to top: radius, squash, height of the centre.
  const tiers: [number, number, number, string][] = [
    [0.1, 0.5, base + 0.105, "#f1e6d6"],
    [0.092, 0.52, base + 0.18, "#f4eadb"],
    [0.078, 0.56, base + 0.25, "#f6eee2"],
  ];
  for (const [r, sq, y, color] of tiers) {
    const g = new THREE.SphereGeometry(r, 64, 12);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const pz = pos.getZ(i);
      // Fine vertical pleats: the radius ripples round the tier.
      const k = 1 + 0.022 * Math.cos(Math.atan2(pz, px) * 32);
      pos.setXYZ(i, px * k, pos.getY(i) * sq, pz * k);
    }
    g.computeVertexNormals();
    g.translate(x, y, z);
    p.push({ g, color, emit: -2, id });
  }
  return p;
}

/** The chair, turned toward the desk: seat, back, post and a star base.
 *  Baked in place, moved to the origin (it spins about its post). */
function chairParts(look: Look): Part[] {
  // v6: a modern ergonomic office chair, low-poly but refined, in matte
  // black and graphite: a five-star base on casters, a gas lift, a padded
  // seat with a waterfall edge, armrests, a curved mesh back in a frame and
  // (round 2) no headrest: a low, slim mid-back, the whole chair at 88 %,
  // so the desk, its lamp and the monitor read clearly from the wide view.
  // Built facing the desk (-z local), then turned and set at the chair's
  // spot; the scene spins it about the post.
  const id = ID.chair;
  const black = "#19191b";
  const graphite = "#2b2b2f";
  const mesh = look.warm ? "#38363a" : palette(look).chair;
  const metal = "#4a4a50";
  const turn = 0.75;
  const S = 0.88;
  const p: Part[] = [];
  const put = (g: THREE.BufferGeometry, color: string, [x, y, z]: [number, number, number], rot?: [number, number, number]) => {
    if (rot) {
      g.rotateX(rot[0]);
      g.rotateY(rot[1]);
      g.rotateZ(rot[2]);
    }
    g.scale(S, S, S);
    g.translate(x * S, y * S, z * S);
    g.rotateY(turn);
    g.translate(CHAIR_AT.x, 0, CHAIR_AT.z);
    p.push({ g, color, id });
  };
  const B = (w: number, h: number, d: number, at: [number, number, number], color: string, rot?: [number, number, number]) =>
    put(new THREE.BoxGeometry(w, h, d), color, at, rot);
  const Y = (rt: number, rb: number, h: number, at: [number, number, number], color: string, seg = 10, rot?: [number, number, number]) =>
    put(new THREE.CylinderGeometry(rt, rb, h, seg), color, at, rot);

  // Base: a hub, five legs dipping to the casters.
  Y(0.05, 0.055, 0.05, [0, 0.09, 0], black, 12);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.2;
    const cx = Math.cos(a);
    const cz = Math.sin(a);
    B(0.3, 0.028, 0.045, [cx * 0.16, 0.075, cz * 0.16], black, [0, -a, -0.08]);
    Y(0.01, 0.01, 0.03, [cx * 0.3, 0.05, cz * 0.3], metal, 6);
    Y(0.026, 0.026, 0.028, [cx * 0.3, 0.026, cz * 0.3], graphite, 10, [Math.PI / 2, -a + Math.PI / 2, 0]);
  }
  // Gas lift: a dark chrome post in a black sleeve; the mechanism under the seat.
  Y(0.02, 0.02, 0.3, [0, 0.26, 0], metal, 10);
  Y(0.032, 0.036, 0.13, [0, 0.17, 0], black, 12);
  B(0.24, 0.04, 0.24, [0, 0.415, 0.01], black);
  // Seat: a padded cushion with a rounded waterfall front.
  B(0.5, 0.075, 0.46, [0, 0.47, 0.01], graphite);
  B(0.46, 0.01, 0.42, [0, 0.511, 0.01], mesh);
  Y(0.038, 0.038, 0.5, [0, 0.468, -0.22], graphite, 10, [0, 0, Math.PI / 2]);
  // Armrests: a post from under the seat, a soft pad.
  for (const sx of [-1, 1]) {
    B(0.03, 0.2, 0.05, [sx * 0.265, 0.56, 0.06], black);
    B(0.045, 0.02, 0.1, [sx * 0.24, 0.45, 0.06], black);
    B(0.075, 0.03, 0.25, [sx * 0.265, 0.675, 0.02], graphite);
  }
  // The spine: from behind the seat up to the back.
  B(0.07, 0.26, 0.035, [0, 0.56, 0.27], black, [-0.22, 0, 0]);
  // The back: a gentle arc of mesh panels in a black frame, leaning back.
  const R = 0.6;
  const n = 5;
  const span = 0.68;
  const lean = -0.12;
  const backY = 0.8;
  const backZ = 0.31;
  const arc = (a: number, r = R): [number, number] => [Math.sin(a) * r, backZ - r * (1 - Math.cos(a))];
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n - 0.5) * span;
    const [x, z] = arc(a);
    const w = (span / n) * R + 0.004;
    B(w, 0.38, 0.012, [x, backY, z], mesh, [lean, a, 0]);
    B(w, 0.026, 0.028, [x, backY + 0.2, z + 0.024], black, [lean, a, 0]);
    B(w, 0.026, 0.028, [x, backY - 0.2, z - 0.024], black, [lean, a, 0]);
  }
  for (const sx of [-1, 1]) {
    const a = sx * span * 0.5;
    const [x, z] = arc(a);
    B(0.026, 0.43, 0.028, [x, backY, z], black, [lean, a, 0]);
  }
  return p;
}

/** The roller blind: a box at the top of the window and the sheet, built
 *  hanging all the way down; the scene scales it from the top. */
function blindParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.blind;
  const { z, w, h } = WINDOW;
  const x = LEFT + 0.05;
  return [
    box(0.05, 0.05, w + 0.1, [x, BLIND_TOP + 0.02, z], C.sill, { id }),
    box(0.006, h + 0.02, w, [x + 0.008, BLIND_TOP - (h + 0.02) / 2, z], "#6f695f", { id, seg: [1, 6, 1] }),
    box(0.014, 0.016, w + 0.02, [x + 0.01, BLIND_TOP - h - 0.02, z], C.deskLeg, { id }),
    box(0.008, 0.05, 0.008, [x + 0.012, BLIND_TOP - h - 0.05, z + w * 0.3], C.lamp, { id }),
  ];
}

/** A drawer in the desk's front right, closed. */
function drawerParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.drawer;
  const { x, y, z } = DRAWER;
  return [
    box(0.42, 0.08, 0.02, [x, y, z - 0.01], C.desk, { id, tex: WOOD }),
    box(0.4, 0.06, 0.4, [x, y - 0.004, z - 0.22], C.deskLeg, { id }),
    box(0.12, 0.012, 0.016, [x, y + 0.004, z + 0.008], C.lamp, { id }),
  ];
}

/** A light switch for the room light. */
function switchParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.lightSwitch;
  const s = SWITCH_AT;
  return [
    box(0.07, 0.11, 0.012, [s.x, s.y, s.z], C.pot, { id }),
    box(0.022, 0.04, 0.014, [s.x, s.y, s.z + 0.01], C.object, { id }),
  ];
}

/** A small record player; the platter is its own mesh (it turns). */
function recordParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.record;
  const r = RECORD_AT;
  return [
    box(0.22, 0.035, 0.17, [r.x + 0.02, DESK_TOP + 0.018, r.z], C.objectDark, { id }),
    box(0.006, 0.006, 0.09, [r.x + 0.09, DESK_TOP + 0.045, r.z + 0.01], C.chairMetal, { id, rot: [0, 0.35, 0] }),
    cyl(0.012, 0.012, 0.012, [r.x + 0.1, DESK_TOP + 0.042, r.z - 0.05], C.chairMetal, { seg: 10, id }),
    box(0.012, 0.006, 0.012, [r.x + 0.11, DESK_TOP + 0.038, r.z + 0.065], C.lamp, { id, emit: -0.6 }),
  ];
}
function platterParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.record;
  const r = RECORD_AT;
  return [
    cyl(0.068, 0.068, 0.006, [r.x, DESK_TOP + 0.039, r.z], "#151412", { seg: 24, id }),
    cyl(0.024, 0.024, 0.0015, [r.x, DESK_TOP + 0.0425, r.z], C.lamp, { seg: 16, id }),
    box(0.012, 0.0016, 0.006, [r.x + 0.04, DESK_TOP + 0.0425, r.z], "#3a3733", { id }),
  ];
}

function posterParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.poster;
  // A framed print: plain blocks, no mark.
  return [
    box(0.62, 0.8, 0.025, [0.95, 1.75, BACK + 0.013], C.frame, { id }),
    box(0.52, 0.7, 0.01, [0.95, 1.75, BACK + 0.03], C.print, { id }),
    box(0.2, 0.2, 0.004, [0.95, 1.85, BACK + 0.036], C.lamp, { id }),
  ];
}

function notepadParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.notepad;
  return [
    box(0.17, 0.012, 0.23, [0.5, DESK_TOP + 0.006, DESK_Z + 0.12], C.notepad, { rot: [0, -0.25, 0], id }),
    box(0.012, 0.012, 0.15, [0.61, DESK_TOP + 0.018, DESK_Z + 0.1], C.pen, { rot: [0, -0.4, 0], id }),
  ];
}

function monitorParts(look: Look): Part[] {
  const C = palette(look);
  const { center: s, width, height } = SCREEN;
  const id = ID.monitor;
  return [
    box(0.24, 0.015, 0.16, [s.x, DESK_TOP + 0.008, s.z - 0.02], C.bezel, { id }),
    box(0.04, 0.24, 0.03, [s.x, DESK_TOP + 0.13, s.z - 0.04], C.bezel, { id }),
    box(width + 0.03, height + 0.03, 0.025, [s.x, s.y, s.z - 0.014], C.bezel, { id }),
    // The panel itself; the HTML screen sits just in front of it.
    box(width, height, 0.002, [s.x, s.y, s.z], C.screen, { emit: 0.04, id }),
  ];
}

/** One book per project, upright on the lower shelf. Returns each book's
 *  geometry (baked in place) and its spine centre. */
function bookParts(count: number, look: Look) {
  const C = palette(look);
  const books: { part: Part; spine: THREE.Vector3 }[] = [];
  const t = 0.042;
  const x0 = -1.78;
  for (let i = 0; i < count; i++) {
    const h = 0.2 + ((i * 37) % 7) * 0.011;
    const x = x0 + i * (t + 0.006);
    books.push({
      part: box(t, h, 0.17, [x, SHELF_LOW + 0.015 + h / 2, SHELF_Z], C.books[i % C.books.length]!, { id: ID.book + i }),
      spine: new THREE.Vector3(x, SHELF_LOW + 0.015 + h / 2, SHELF_Z + 0.085),
    });
  }
  return books;
}

// ---------------------------------------------------------------------------
// Project objects (v3): each project as a thing that is what it does.

/** A flat screen on an object, drawn by the scene as a canvas texture. */
export type ThingScreen = { center: THREE.Vector3; w: number; h: number; rot: [number, number, number] };
export type Thing = { slug: string; parts: Part[]; spot: THREE.Vector3; screen?: ThingScreen; glow?: THREE.Vector3 };

const HIGH_Y = SHELF_HIGH + 0.015;
/** The night table's top surface; the display sits in two rows on it. */
const TY = NIGHT_TABLE.top + 0.031;
const TX = NIGHT_TABLE.x;
const BACK_ROW = NIGHT_TABLE.z - 0.1;
const FRONT_ROW = NIGHT_TABLE.z + 0.1;

/** Launches: a small rocket on a stand. */
function rocket(id: number, C: Palette): Thing {
  const x = TX - 0.17;
  const z = BACK_ROW;
  const y = TY;
  const p: Part[] = [
    cyl(0.045, 0.05, 0.014, [x, y + 0.007, z], C.objectDark, { seg: 16, id }),
    cyl(0.004, 0.004, 0.05, [x, y + 0.035, z], C.chairMetal, { seg: 6, id }),
    cyl(0.017, 0.017, 0.15, [x, y + 0.135, z], C.object, { seg: 14, id }),
    cyl(0.017, 0.017, 0.012, [x, y + 0.16, z], C.lamp, { seg: 14, id }),
    cyl(0.0, 0.017, 0.055, [x, y + 0.2375, z], C.object, { seg: 14, id }),
    cyl(0.012, 0.016, 0.016, [x, y + 0.052, z], C.objectDark, { seg: 12, id }),
  ];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    p.push(box(0.004, 0.045, 0.024, [x + Math.cos(a) * 0.024, y + 0.085, z + Math.sin(a) * 0.024], C.objectDark, { rot: [0, -a, 0], id }));
  }
  return { slug: "launches", parts: p, spot: new THREE.Vector3(x, y + 0.14, z) };
}

/** Family dashboard: a small framed tile display, standing. */
function tiles(id: number, C: Palette): Thing {
  const x = TX;
  const z = BACK_ROW - 0.02;
  const y = TY;
  const lean = -0.14;
  const p: Part[] = [box(0.17, 0.125, 0.014, [x, y + 0.064, z], C.objectDark, { rot: [lean, 0, 0], id })];
  const cols = [C.object, C.lamp, "#8f8a80", C.object];
  for (let i = 0; i < 4; i++) {
    const cx = x + (i % 2 ? 0.038 : -0.038);
    const cy = y + 0.064 + (i < 2 ? 0.026 : -0.026);
    const dz = (cy - (y + 0.064)) * Math.sin(-lean);
    p.push(box(0.068, 0.044, 0.003, [cx, cy, z + 0.008 + dz], cols[i]!, { rot: [lean, 0, 0], id, emit: 0.35 }));
  }
  p.push(box(0.1, 0.008, 0.05, [x, y + 0.004, z - 0.012], C.objectDark, { id }));
  return { slug: "family-dashboard", parts: p, spot: new THREE.Vector3(x, y + 0.07, z) };
}

/** Still: a small browser window as a pane of glass on a foot. */
function browserCard(id: number, C: Palette): Thing {
  const x = TX + 0.17;
  const z = BACK_ROW + 0.01;
  const y = TY;
  const w = 0.14;
  const h = 0.11;
  const cy = y + 0.016 + h / 2;
  const p: Part[] = [
    box(0.09, 0.012, 0.04, [x, y + 0.006, z], C.objectDark, { id }),
    box(w, h, 0.005, [x, cy, z], C.glass, { id, emit: 0.22 }),
    box(w, 0.016, 0.006, [x, cy + h / 2 - 0.008, z + 0.001], "#8f9799", { id, emit: 0.2 }),
    box(0.044, 0.07, 0.006, [x - w / 2 + 0.026, cy - 0.012, z + 0.001], "#b9c1c3", { id, emit: 0.2 }),
  ];
  for (let i = 0; i < 3; i++) p.push(box(0.006, 0.006, 0.007, [x - w / 2 + 0.01 + i * 0.009, cy + h / 2 - 0.008, z + 0.002], C.objectDark, { id }));
  return { slug: "still", parts: p, spot: new THREE.Vector3(x, cy, z) };
}

/** AXA: a small terminal on the upper shelf, beside the agents. */
function terminal(id: number, C: Palette): Thing {
  const x = -1.3;
  const z = SHELF_Z + 0.01;
  const y = HIGH_Y;
  const p: Part[] = [
    box(0.1, 0.07, 0.06, [x, y + 0.035, z], C.objectDark, { id }),
    box(0.082, 0.05, 0.003, [x, y + 0.04, z + 0.031], "#1d1b18", { id, emit: 0.9 }),
    box(0.056, 0.004, 0.003, [x - 0.01, y + 0.054, z + 0.0335], "#e8b878", { id, emit: 0.95 }),
    box(0.036, 0.004, 0.003, [x - 0.02, y + 0.044, z + 0.0335], "#e8b878", { id, emit: 0.95 }),
    box(0.046, 0.004, 0.003, [x - 0.015, y + 0.034, z + 0.0335], "#e8b878", { id, emit: 0.95 }),
    box(0.008, 0.008, 0.003, [x - 0.034, y + 0.024, z + 0.0335], "#e8b878", { id, emit: 1 }),
  ];
  return { slug: "axa", parts: p, spot: new THREE.Vector3(x, y + 0.04, z + 0.03), glow: new THREE.Vector3(x, y + 0.04, z + 0.04) };
}

/** Morning Brief: a phone face up on the desk; its screen is a texture. */
function phone(id: number, C: Palette): Thing {
  const x = TX + 0.01;
  const z = FRONT_ROW;
  const rotY = -0.2;
  const p: Part[] = [box(0.075, 0.008, 0.15, [x, TY + 0.004, z], C.objectDark, { rot: [0, rotY, 0], id })];
  return {
    slug: "morning-brief",
    parts: p,
    spot: new THREE.Vector3(x, TY + 0.01, z),
    screen: { center: new THREE.Vector3(x, TY + 0.0085, z), w: 0.066, h: 0.14, rot: [-Math.PI / 2, 0, rotY] },
  };
}

/** Feed: a tablet on the desk, headline rows on its screen. */
function tablet(id: number, C: Palette): Thing {
  const x = TX - 0.16;
  const z = FRONT_ROW;
  const rotY = 0.35;
  const p: Part[] = [box(0.16, 0.008, 0.11, [x, TY + 0.004, z], C.objectDark, { rot: [0, rotY, 0], id })];
  return {
    slug: "feed",
    parts: p,
    spot: new THREE.Vector3(x, TY + 0.01, z),
    screen: { center: new THREE.Vector3(x, TY + 0.0085, z), w: 0.148, h: 0.1, rot: [-Math.PI / 2, 0, rotY] },
  };
}

/** keyhints: a few loose keycaps by the keyboard, one in the accent. */
function keycaps(id: number, C: Palette): Thing {
  const kx = TX + 0.17;
  const kz = FRONT_ROW;
  const caps: [number, number, number, string][] = [
    [kx - 0.03, kz - 0.005, 0.3, C.object],
    [kx + 0.005, kz + 0.025, -0.2, C.lamp],
    [kx + 0.035, kz - 0.01, 0.7, C.object],
    [kx - 0.005, kz - 0.035, 1.1, "#8f8a80"],
  ];
  const p: Part[] = [];
  for (const [x, z, r, col] of caps) {
    p.push(box(0.024, 0.01, 0.024, [x, TY + 0.005, z], col, { rot: [0, r, 0], id }));
    p.push(box(0.017, 0.005, 0.017, [x, TY + 0.0125, z], col, { rot: [0, r, 0], id }));
  }
  return { slug: "keyhints", parts: p, spot: new THREE.Vector3(kx, TY + 0.01, kz) };
}

const THINGS: Record<string, (id: number, C: Palette) => Thing> = {
  launches: rocket,
  "family-dashboard": tiles,
  still: browserCard,
  axa: terminal,
  "morning-brief": phone,
  feed: tablet,
  keyhints: keycaps,
};
export const THING_SLUGS = Object.keys(THINGS);

/** Live studio: a tiny desk with a seated worker, one per shelf slot, on
 *  the upper shelf. Each is built at the origin (the scene places it, so a
 *  worker can bob or lean without rebaking); the lamp dot is separate. */
export const FIGURE_SLOTS = 7;
export const figureSlot = (i: number) => new THREE.Vector3(-1.8 + i * 0.066, 1.665, BACK + 0.13);
function figureParts(look: Look): Part[] {
  const C = palette(look);
  const id = ID.figure;
  return [
    box(0.05, 0.004, 0.032, [0, 0.036, -0.02], C.desk, { id }),
    box(0.004, 0.034, 0.004, [-0.022, 0.018, -0.032], C.deskLeg, { id }),
    box(0.004, 0.034, 0.004, [0.022, 0.018, -0.032], C.deskLeg, { id }),
    box(0.026, 0.017, 0.002, [0, 0.048, -0.032], C.bezel, { id, emit: 0.3 }),
    // The worker: body and head, facing the little screen.
    box(0.02, 0.03, 0.014, [0, 0.032, 0.012], C.chair, { id }),
    box(0.014, 0.014, 0.014, [0, 0.056, 0.01], C.pot, { id }),
  ];
}

// ---------------------------------------------------------------------------
// Baking

const tmp = { d: new THREE.Vector3(), q: new THREE.Vector3() };

/** 1 at a surface far from a plane, darker near it; 1 when on the plane. */
const near = (dist: number, k: number, depth: number) => (dist < 0.004 ? 1 : 1 - depth * Math.exp(-dist * k));

/** Boxes that cast soft contact shadows in v3: [min, max, strength]. */
type Occluder = [THREE.Vector3, THREE.Vector3, number];
const ob = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, k = 0.5): Occluder => [
  new THREE.Vector3(x0, y0, z0),
  new THREE.Vector3(x1, y1, z1),
  k,
];
const OCCLUDERS: Occluder[] = [
  // On the desk: monitor foot and panel, keyboard, lamp base, notepad, phone, tablet.
  ob(-0.07, DESK_TOP, -1.915, 0.17, DESK_TOP + 0.015, -1.755, 0.55),
  ob(-0.29, 0.87, -1.82, 0.39, 1.3, -1.79, 0.35),
  ob(KEYBOARD.x - 0.169, DESK_TOP, KEYBOARD.z - 0.057, KEYBOARD.x + 0.169, DESK_TOP + 0.016, KEYBOARD.z + 0.057, 0.45),
  ob(DESK_LAMP.x - 0.056, DESK_TOP, DESK_LAMP.z - 0.056, DESK_LAMP.x + 0.056, DESK_TOP + 0.03, DESK_LAMP.z + 0.056, 0.5),
  ob(0.42, DESK_TOP, -1.72, 0.58, DESK_TOP + 0.012, -1.48, 0.35),
  ob(0.65, DESK_TOP, -1.55, 0.75, DESK_TOP + 0.008, -1.39, 0.3),
  ob(-0.8, DESK_TOP, -1.52, -0.6, DESK_TOP + 0.008, -1.38, 0.3),
  // Under the shelves (on the wall) and the desk (on the floor).
  ob(-1.85, SHELF_LOW - 0.015, BACK, -1.05, SHELF_LOW + 0.015, BACK + 0.24, 0.55),
  ob(-1.85, SHELF_HIGH - 0.015, BACK, -1.05, SHELF_HIGH + 0.015, BACK + 0.24, 0.55),
  ob(-0.85, DESK_TOP - 0.05, -2.08, 0.85, DESK_TOP, -1.36, 0.35),
  // The chair on the floor and the rug, the whiteboard and poster on the wall.
  ob(-0.32, 0.44, -1.3, 0.22, 0.52, -0.74, 0.45),
  ob(WHITEBOARD.x - 0.41, WHITEBOARD.y - 0.27, BACK, WHITEBOARD.x + 0.41, WHITEBOARD.y + 0.27, BACK + 0.02, 0.4),
  // The night table on the floor and the wall, the display on its top.
  ob(NIGHT_TABLE.x - 0.27, NIGHT_TABLE.top, NIGHT_TABLE.z - 0.2, NIGHT_TABLE.x + 0.27, NIGHT_TABLE.top + 0.03, NIGHT_TABLE.z + 0.2, 0.45),
  ob(NIGHT_TABLE.x - 0.22, NIGHT_TABLE.top + 0.03, NIGHT_TABLE.z - 0.16, NIGHT_TABLE.x + 0.22, NIGHT_TABLE.top + 0.1, NIGHT_TABLE.z - 0.06, 0.35),
  ob(RECORD_AT.x - 0.09, DESK_TOP, RECORD_AT.z - 0.085, RECORD_AT.x + 0.13, DESK_TOP + 0.035, RECORD_AT.z + 0.085, 0.45),
  ob(0.64, 1.35, BACK, 1.26, 2.15, BACK + 0.025, 0.4),
];
const cp = new THREE.Vector3();
function contact(p: THREE.Vector3) {
  let ao = 1;
  for (const [lo, hi, k] of OCCLUDERS) {
    cp.copy(p).clamp(lo, hi);
    const d = cp.distanceTo(p);
    if (d < 0.003) continue; // on the occluder itself
    ao *= 1 - k * Math.exp(-d * 22);
  }
  return ao;
}

export type Channels = { sky: number; ao: number; lamp: number; win: number; glow: number; side: number };

/** The light channels at one vertex. Exported for tests. */
export function channels(p: THREE.Vector3, n: THREE.Vector3, look: Look = V2, contactShadows = true): Channels {
  const sky = look.premium ? 0.62 + 0.38 * n.y : 0.5 + 0.5 * n.y;

  // Desk lamp (v7, the tiered globe): light all round, strongest below —
  // a soft warm pool on the desk and a glow up the wall behind it.
  const toLamp = tmp.d.copy(LAMP_BULB).sub(p);
  const dl = toLamp.length();
  toLamp.divideScalar(dl || 1);
  const cone = 0.45 + 0.55 * THREE.MathUtils.smoothstep(toLamp.y, -0.3, 0.6);
  const facing = Math.max(0, n.dot(toLamp));
  // A tight pool under the shade, plus a soft spill that warms the walls.
  // v3: a wider, softer pool and a warmer spill.
  const lamp = look.premium
    ? (facing * cone * cone) / (1 + 4 * dl * dl) + (0.24 * (0.3 + 0.7 * facing)) / (1 + 1.6 * dl * dl)
    : (facing * cone * cone) / (1 + 7 * dl * dl) + (0.12 * facing) / (1 + 2.5 * dl * dl);

  // Window: diffuse light from the opening, plus the sunlit patch — trace
  // back along the sun direction to the wall and test the opening.
  const toWin = tmp.d.set(LEFT, WINDOW.y, WINDOW.z).sub(p);
  const dw = toWin.length();
  toWin.divideScalar(dw || 1);
  let win = (0.55 * Math.max(0, n.dot(toWin))) / (1 + 0.35 * dw * dw);
  const back = (p.x - LEFT) / SUN_DIR.x; // distance back along the ray to the wall
  if (back > 0.01) {
    const q = tmp.q.copy(p).addScaledVector(SUN_DIR, -back);
    const inside =
      THREE.MathUtils.smoothstep(WINDOW.w / 2 - Math.abs(q.z - WINDOW.z), -0.04, 0.08) *
      THREE.MathUtils.smoothstep(WINDOW.h / 2 - Math.abs(q.y - WINDOW.y), -0.04, 0.08);
    win += 0.9 * inside * Math.max(0, -n.dot(SUN_DIR));
  }

  // Monitor glow on what faces it.
  const toScreen = tmp.d.copy(SCREEN.center).sub(p);
  const ds = toScreen.length();
  toScreen.divideScalar(ds || 1);
  const front = THREE.MathUtils.smoothstep(-toScreen.z, -0.1, 0.4);
  const glow = (Math.max(0, n.dot(toScreen)) * front) / (1 + (look.premium ? 9 : 14) * ds * ds);

  // Occlusion: corners, the floor under the desk, the wall behind it.
  let ao = look.premium
    ? near(p.y, 3, 0.45) * near(p.z - BACK, 3, 0.4) * near(p.x - LEFT, 3, 0.4)
    : near(p.y, 5, 0.4) * near(p.z - BACK, 5, 0.35) * near(p.x - LEFT, 5, 0.35);
  const underDesk =
    p.y < DESK_TOP - 0.03
      ? THREE.MathUtils.smoothstep(0.95 - Math.abs(p.x), 0, 0.25) *
        THREE.MathUtils.smoothstep(0.42 - Math.abs(p.z - DESK_Z), 0, 0.2)
      : 0;
  ao *= 1 - 0.55 * underDesk;
  if (look.premium && contactShadows) ao *= contact(p);

  // The night table's picture light: a small warm cone, down and out.
  const toSide = tmp.d.copy(SIDE_LIGHT).sub(p);
  const dsd = toSide.length();
  toSide.divideScalar(dsd || 1);
  const sideCone = THREE.MathUtils.smoothstep(toSide.y, 0.25, 0.8);
  const side = (Math.max(0, n.dot(toSide)) * sideCone) / (1 + 9 * dsd * dsd) + (0.05 * Math.max(0, n.dot(toSide))) / (1 + 6 * dsd * dsd);
  return { sky, ao, lamp, win, glow, side };
}

/** Which axis a face normal mostly points along. */
const axisOf = (n: THREE.Vector3) => {
  const x = Math.abs(n.x);
  const y = Math.abs(n.y);
  const z = Math.abs(n.z);
  return y >= x && y >= z ? 1 : x >= z ? 0 : 2;
};

const P = new THREE.Vector3();
const N = new THREE.Vector3();
const Q = new THREE.Vector3();
const ZERO: Channels = { sky: 0, ao: 0, lamp: 0, win: 0, glow: 0, side: 0 };
/** Run a build step to the end, at once (the tests, and anything small). */
function finish<T>(gen: Generator<void, T, void>): T {
  for (;;) {
    const r = gen.next();
    if (r.done) return r.value;
  }
}
/** Vertices baked between pauses: a few milliseconds on a slow phone. */
const SLICE = 1500;

/** The bake as steps: it pauses every SLICE vertices, so buildRoomAsync
 *  can spread the work over many short tasks (v10). The result is the same
 *  as baking at once. */
function* bakeGen(parts: Part[], look: Look): Generator<void, THREE.BufferGeometry, void> {
  const geoms: THREE.BufferGeometry[] = [];
  let since = 0;
  for (const { g, color, emit = 0, id = 0, tex = 0, face = false } of parts) {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute("uv");
    flat.computeVertexNormals(); // non-indexed: one normal per face (facets)
    const pos = flat.attributes.position as THREE.BufferAttribute;
    const nor = flat.attributes.normal as THREE.BufferAttribute;
    const albedo = new Float32Array(pos.count * 3);
    const l1 = new Float32Array(pos.count * 3);
    const l2 = new Float32Array(pos.count * 3);
    const ids = new Float32Array(pos.count).fill(id);
    const texs = new Float32Array(pos.count);
    const sides = new Float32Array(pos.count);
    const a = new THREE.Color(color);
    let c = ZERO;
    for (let i = 0; i < pos.count; i++) {
      if (!face || i % 3 === 0) {
        P.fromBufferAttribute(pos, i);
        N.fromBufferAttribute(nor, i);
        if (face) P.add(Q.fromBufferAttribute(pos, i + 1)).add(Q.fromBufferAttribute(pos, i + 2)).multiplyScalar(1 / 3);
        // Face-baked parts (leaves, stems) stand clear of the surfaces the
        // contact shadows darken: skip those, most of the cost.
        c = channels(P, N, look, !face);
      }
      // (Plain writes: no array per vertex, the room has tens of thousands.)
      const k = i * 3;
      albedo[k] = a.r;
      albedo[k + 1] = a.g;
      albedo[k + 2] = a.b;
      l1[k] = c.sky;
      l1[k + 1] = c.ao;
      l1[k + 2] = c.lamp;
      l2[k] = c.win;
      l2[k + 1] = c.glow;
      l2[k + 2] = emit;
      texs[i] = tex ? tex * 3 + axisOf(N) : 0;
      sides[i] = c.side;
      if (++since >= SLICE) {
        since = 0;
        yield;
      }
    }
    flat.setAttribute("albedo", new THREE.BufferAttribute(albedo, 3));
    flat.setAttribute("aL1", new THREE.BufferAttribute(l1, 3));
    flat.setAttribute("aL2", new THREE.BufferAttribute(l2, 3));
    flat.setAttribute("aId", new THREE.BufferAttribute(ids, 1));
    flat.setAttribute("aTex", new THREE.BufferAttribute(texs, 1));
    flat.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
    // v5: the facet normals stay, for the per-pixel practical lights.
    geoms.push(flat);
  }
  yield;
  const merged = mergeGeometries(geoms)!;
  geoms.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/** Every mesh's geometry, built once per look. Project objects are keyed by
 *  the slugs given, in that order (their ids are BOOK + index). */
export function buildRoom(bookCount: number, look: Look = V2, slugs: string[] = [], floorKind: FloorLampKind = "arc", decor: Decor = NO_DECOR) {
  return finish(buildRoomGen(bookCount, look, slugs, floorKind, decor));
}

/** v10: the same build, spread over short tasks (about 10 ms each, between
 *  them the page stays responsive), so entering the room on a phone is no
 *  longer one long task. Resolves with exactly what buildRoom returns; an
 *  aborted build stops at its next pause and never resolves. */
export function buildRoomAsync(
  signal: AbortSignal,
  bookCount: number,
  look: Look,
  slugs: string[],
  floorKind: FloorLampKind,
  decor: Decor,
): Promise<RoomGeometry> {
  const gen = buildRoomGen(bookCount, look, slugs, floorKind, decor);
  return new Promise((resolve) => {
    const ch = new MessageChannel();
    const step = () => {
      if (signal.aborted) {
        ch.port1.close();
        return;
      }
      const end = performance.now() + 10;
      let r = gen.next();
      while (!r.done && performance.now() < end) r = gen.next();
      if (!r.done) {
        ch.port2.postMessage(0);
        return;
      }
      ch.port1.close();
      if (signal.aborted) disposeRoom(r.value);
      else resolve(r.value);
    };
    ch.port1.onmessage = step;
    step();
  });
}

function* buildRoomGen(bookCount: number, look: Look, slugs: string[], floorKind: FloorLampKind, decor: Decor) {
  const C = palette(look);
  const books = bookParts(bookCount, look);
  const things = [];
  for (const [i, slug] of slugs.entries()) {
    const make = THINGS[slug];
    if (!make) continue;
    const t = make(ID.thing + i, C);
    things.push({ slug, index: i, geometry: yield* bakeGen(t.parts, look), spot: t.spot, screen: t.screen, glow: t.glow });
  }
  yield;
  // v6 perf: the LED strip is baked into the room (one draw call less);
  // its colour comes from the shader by id, so it needs no mesh of its own.
  const roomPartList = [...roomParts(look, things.length ? -1.12 : -1.25, things.length > 0, decor), ...(look.warm ? ledParts() : [])];
  yield;
  const room = yield* bakeGen(roomPartList, look);
  const chair = yield* bakeAt(chairParts(look), look, CHAIR_AT);
  const blind = yield* bakeAt(blindParts(look), look, new THREE.Vector3(0, BLIND_TOP, 0));
  const drawer = yield* bakeGen(drawerParts(look), look);
  const lightSwitch = yield* bakeGen(switchParts(look), look);
  const record = yield* bakeGen(recordParts(look), look);
  const platter = yield* bakeAt(platterParts(look), look, RECORD_AT);
  const whiteboard = yield* bakeGen(whiteboardParts(look), look);
  const monitor = yield* bakeGen(monitorParts(look), look);
  const lamp = yield* bakeGen(lampParts(), look);
  const poster = yield* bakeGen(posterParts(look), look);
  const notepad = yield* bakeGen(notepadParts(look), look);
  const bookGeo = [];
  for (const b of books) bookGeo.push({ geometry: yield* bakeGen([b.part], look), spine: b.spine });
  const figure = yield* bakeFigure(look);
  const practical = look.warm
    ? {
        pendants: yield* bakeGen(pendantParts(), look),
        floorLamp: yield* bakeGen(floorLampParts(floorKind), look),
        track: yield* bakeGen(trackParts(), look),
      }
    : null;
  return { room, chair, blind, drawer, lightSwitch, record, platter, whiteboard, monitor, lamp, poster, notepad, books: bookGeo, things, figure, practical };
}
export type RoomGeometry = ReturnType<typeof buildRoom>;

/** Baked in place (so it is lit where it stands), then moved so `origin`
 *  is the mesh's origin: for things that turn, slide or roll. */
function* bakeAt(parts: Part[], look: Look, origin: THREE.Vector3) {
  const g = yield* bakeGen(parts, look);
  g.translate(-origin.x, -origin.y, -origin.z);
  g.computeBoundingSphere();
  g.computeBoundingBox();
  return g;
}

/** Baked where the middle slot stands (so it is lit like the shelf), then
 *  moved back to the origin for the scene to place per slot. */
function* bakeFigure(look: Look) {
  const at = figureSlot(Math.floor(FIGURE_SLOTS / 2));
  const parts = figureParts(look);
  parts.forEach((p) => p.g.translate(at.x, at.y, at.z));
  const g = yield* bakeGen(parts, look);
  g.translate(-at.x, -at.y, -at.z);
  g.computeBoundingSphere();
  return g;
}

export function disposeRoom(g: RoomGeometry) {
  for (const x of [g.room, g.whiteboard, g.monitor, g.lamp, g.poster, g.notepad, g.figure, g.chair, g.blind, g.drawer, g.lightSwitch, g.record, g.platter])
    x.dispose();
  g.books.forEach((b) => b.geometry.dispose());
  g.things.forEach((t) => t.geometry.dispose());
  if (g.practical) for (const x of Object.values(g.practical)) x.dispose();
}
