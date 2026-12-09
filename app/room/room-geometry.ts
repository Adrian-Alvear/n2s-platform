import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/**
 * The studio corner, built from primitives and lit once, on the CPU.
 *
 * Every piece is a box, plane or cylinder, flattened to non-indexed faces
 * (the low-poly facets) and merged into two meshes: the room and the
 * monitor (the click target). Lighting is baked into vertex colours here —
 * a hemisphere fill, a soft key from the front, the desk lamp's warm pool,
 * the screen's glow and a corner/under-desk occlusion term — so the scene
 * draws with MeshBasicMaterial: no lights, no shadows, one shader program.
 *
 * Units are metres. Floor y = 0, back wall z = BACK, left wall x = LEFT.
 */
export const BACK = -2.1;
export const LEFT = -2.3;
const DESK_TOP = 0.75;
const DESK_Z = -1.72;

/** The monitor's screen: centre, size (world units) and facing (+z). */
export const SCREEN = {
  center: new THREE.Vector3(0.05, 1.13, -1.795),
  width: 0.64,
  height: 0.4,
} as const;

const LAMP_BULB = new THREE.Vector3(-0.5, 1.1, -1.66);

/** Dark studio palette (app/motion L1): near-black warm, off-white, one
 *  muted accent. Albedos stay close to that range on purpose. */
const C = {
  wall: "#2b2925",
  wallLeft: "#262420",
  floor: "#1c1a17",
  rug: "#3a3026",
  desk: "#5b5348",
  deskLeg: "#2a2825",
  chair: "#34312c",
  chairMetal: "#77726a",
  bezel: "#161513",
  screen: "#0e0e0c",
  lamp: "#c9a46e",
  bulb: "#fff1d2",
  shelf: "#4d463d",
  bookA: "#ece8df",
  bookB: "#a39e93",
  bookC: "#c9a46e",
  pot: "#d9d3c7",
  leaf: "#6d6c5e",
  frame: "#ece8df",
  print: "#1f1e1b",
} as const;

type Part = { g: THREE.BufferGeometry; color: string; emissive?: number };

function place(
  g: THREE.BufferGeometry,
  [x, y, z]: [number, number, number],
  rot?: [number, number, number],
) {
  if (rot) {
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
  }
  g.translate(x, y, z);
  return g;
}

const box = (
  w: number,
  h: number,
  d: number,
  at: [number, number, number],
  color: string,
  opts: { seg?: [number, number, number]; rot?: [number, number, number]; emissive?: number } = {},
): Part => ({
  g: place(new THREE.BoxGeometry(w, h, d, ...(opts.seg ?? [1, 1, 1])), at, opts.rot),
  color,
  emissive: opts.emissive,
});

const cyl = (
  rTop: number,
  rBottom: number,
  h: number,
  at: [number, number, number],
  color: string,
  opts: { seg?: number; rot?: [number, number, number]; emissive?: number } = {},
): Part => ({
  g: place(new THREE.CylinderGeometry(rTop, rBottom, h, opts.seg ?? 10), at, opts.rot),
  color,
  emissive: opts.emissive,
});

/** A square rod from a to b. */
function rod(a: THREE.Vector3, b: THREE.Vector3, t: number, color: string): Part {
  const dir = new THREE.Vector3().subVectors(b, a);
  const g = new THREE.BoxGeometry(t, dir.length(), t);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return { g, color };
}

function roomParts(): Part[] {
  const p: Part[] = [];
  // Shell: floor, back wall, left wall. Subdivided so the baked light pools
  // and corner shadows have vertices to live on.
  p.push({ g: place(new THREE.PlaneGeometry(6, 6, 30, 30), [0.4, 0, 0.6], [-Math.PI / 2, 0, 0]), color: C.floor });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 30, 22), [0.4, 2.2, BACK]), color: C.wall });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 30, 22), [LEFT, 2.2, 0.6], [0, Math.PI / 2, 0]), color: C.wallLeft });
  p.push(box(2.2, 0.012, 1.5, [0.1, 0.006, -0.75], C.rug, { seg: [12, 1, 8] }));

  // Desk: a slab top on four square legs, with a modesty panel.
  p.push(box(1.7, 0.045, 0.72, [0, DESK_TOP - 0.022, DESK_Z], C.desk, { seg: [16, 1, 8] }));
  for (const [x, z] of [
    [-0.8, DESK_Z - 0.31],
    [0.8, DESK_Z - 0.31],
    [-0.8, DESK_Z + 0.31],
    [0.8, DESK_Z + 0.31],
  ] as const) {
    p.push(box(0.045, DESK_TOP - 0.045, 0.045, [x, (DESK_TOP - 0.045) / 2, z], C.deskLeg));
  }
  p.push(box(1.56, 0.32, 0.02, [0, DESK_TOP - 0.22, DESK_Z - 0.3], C.deskLeg));

  // Keyboard and a notebook on the desk.
  p.push(box(0.42, 0.018, 0.13, [0.05, DESK_TOP + 0.009, DESK_Z + 0.2], C.bezel));
  p.push(box(0.17, 0.012, 0.23, [0.5, DESK_TOP + 0.006, DESK_Z + 0.12], C.bookA, { rot: [0, -0.25, 0] }));

  // Desk lamp: base, two arm segments, a conical shade and a bright bulb.
  p.push(cyl(0.07, 0.08, 0.025, [-0.62, DESK_TOP + 0.012, DESK_Z - 0.05], C.lamp, { seg: 14 }));
  const base = new THREE.Vector3(-0.66, DESK_TOP + 0.02, DESK_Z - 0.06);
  const elbow = new THREE.Vector3(-0.76, DESK_TOP + 0.4, DESK_Z - 0.04);
  const head = new THREE.Vector3(LAMP_BULB.x - 0.03, LAMP_BULB.y + 0.12, LAMP_BULB.z);
  p.push(rod(base, elbow, 0.022, C.lamp), rod(elbow, head, 0.022, C.lamp));
  p.push(cyl(0.035, 0.11, 0.13, [LAMP_BULB.x, LAMP_BULB.y + 0.06, LAMP_BULB.z], C.lamp, { seg: 14, rot: [0, 0, 0.2] }));
  p.push(cyl(0.035, 0.035, 0.03, [LAMP_BULB.x, LAMP_BULB.y, LAMP_BULB.z], C.bulb, { seg: 10, emissive: 1 }));

  // Chair, turned a little toward the room: seat, back, post and a star base.
  const chair = new THREE.Vector3(-0.05, 0, -1.02);
  const turn = 0.75;
  const at = (dx: number, y: number, dz: number): [number, number, number] => {
    const s = Math.sin(turn);
    const c = Math.cos(turn);
    return [chair.x + dx * c + dz * s, y, chair.z - dx * s + dz * c];
  };
  p.push(box(0.5, 0.07, 0.48, at(0, 0.48, 0), C.chair, { rot: [0, turn, 0], seg: [3, 1, 3] }));
  p.push(box(0.46, 0.4, 0.06, at(0, 0.76, 0.25), C.chair, { rot: [-0.12, turn, 0], seg: [3, 3, 1] }));
  p.push(cyl(0.025, 0.025, 0.4, at(0, 0.25, 0), C.chairMetal, { seg: 8 }));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    p.push(
      box(0.3, 0.03, 0.04, at(Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15), C.chairMetal, {
        rot: [0, -a + turn, 0],
      }),
    );
  }

  // Shelf on the back wall, left of the desk, with books and a small plant.
  const sx = -1.45;
  for (const y of [1.25, 1.65]) {
    p.push(box(0.8, 0.03, 0.24, [sx, y, BACK + 0.12], C.shelf, { seg: [6, 1, 2] }));
  }
  const books: [number, number, string, number][] = [
    [-1.76, 0.24, C.bookA, 0],
    [-1.72, 0.2, C.bookB, 0],
    [-1.675, 0.26, C.bookC, 0],
    [-1.63, 0.22, C.bookA, 0],
    [-1.55, 0.18, C.bookB, -0.3],
  ];
  for (const [x, h, col, tilt] of books) {
    p.push(box(0.035, h, 0.17, [x, 1.265 + h / 2, BACK + 0.12], col, { rot: [0, 0, tilt] }));
  }
  p.push(cyl(0.065, 0.05, 0.1, [-1.25, 1.715, BACK + 0.12], C.pot, { seg: 12 }));
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    p.push(
      cyl(0.0, 0.03, 0.2, [-1.25 + Math.cos(a) * 0.03, 1.84, BACK + 0.12 + Math.sin(a) * 0.03], C.leaf, {
        seg: 5,
        rot: [Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45],
      }),
    );
  }
  // A floor plant to the right of the desk.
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

  // A framed print on the back wall: plain blocks, no mark.
  p.push(box(0.62, 0.8, 0.025, [0.95, 1.75, BACK + 0.013], C.frame));
  p.push(box(0.52, 0.7, 0.01, [0.95, 1.75, BACK + 0.03], C.print));
  p.push(box(0.2, 0.2, 0.004, [0.95, 1.85, BACK + 0.036], C.lamp));
  return p;
}

function monitorParts(): Part[] {
  const { center: s, width, height } = SCREEN;
  return [
    box(0.24, 0.015, 0.16, [s.x, DESK_TOP + 0.008, s.z - 0.02], C.bezel),
    box(0.04, 0.24, 0.03, [s.x, DESK_TOP + 0.13, s.z - 0.04], C.bezel),
    box(width + 0.03, height + 0.03, 0.025, [s.x, s.y, s.z - 0.014], C.bezel),
    // The panel itself; the HTML screen sits just in front of it.
    box(width, height, 0.002, [s.x, s.y, s.z], C.screen, { emissive: 0.04 }),
  ];
}

const tmp = {
  p: new THREE.Vector3(),
  n: new THREE.Vector3(),
  d: new THREE.Vector3(),
  c: new THREE.Color(),
  light: new THREE.Color(),
};
const SKY = new THREE.Color("#ece8df").multiplyScalar(0.42);
const GROUND = new THREE.Color("#c9a46e").multiplyScalar(0.08);
const KEY_DIR = new THREE.Vector3(0.55, 0.7, 0.9).normalize();
const KEY = new THREE.Color("#ece8df").multiplyScalar(0.7);
const LAMP = new THREE.Color("#f2cf96").multiplyScalar(2.4);
const GLOW = new THREE.Color("#dcdfe0").multiplyScalar(0.22);

const addScaled = (c: THREE.Color, add: THREE.Color, k: number) => {
  c.r += add.r * k;
  c.g += add.g * k;
  c.b += add.b * k;
};

/** 1 at a surface far from a plane, darker near it; 1 when on the plane. */
const near = (dist: number, k: number, depth: number) =>
  dist < 0.004 ? 1 : 1 - depth * Math.exp(-dist * k);

/** Light one vertex. Exported for tests. */
export function bake(p: THREE.Vector3, n: THREE.Vector3, albedo: THREE.Color, emissive = 0, out = new THREE.Color()) {
  const L = tmp.light.copy(GROUND).lerp(SKY, 0.5 + 0.5 * n.y);
  addScaled(L, KEY, Math.max(0, n.dot(KEY_DIR)));

  const toLamp = tmp.d.copy(LAMP_BULB).sub(p);
  const dl = toLamp.length();
  toLamp.divideScalar(dl || 1);
  // The shade points down: light falls off quickly above the bulb.
  const cone = THREE.MathUtils.smoothstep(-toLamp.y, -0.2, 0.6);
  addScaled(L, LAMP, (Math.max(0, n.dot(toLamp)) * cone) / (1 + 9 * dl * dl));

  const toScreen = tmp.d.copy(SCREEN.center).sub(p);
  const ds = toScreen.length();
  toScreen.divideScalar(ds || 1);
  const front = THREE.MathUtils.smoothstep(-toScreen.z, -0.1, 0.4);
  addScaled(L, GLOW, (Math.max(0, n.dot(toScreen)) * front) / (1 + 14 * ds * ds));

  // Occlusion: corners, the floor under the desk, the wall behind it.
  let ao = near(p.y, 5, 0.4) * near(p.z - BACK, 5, 0.35) * near(p.x - LEFT, 5, 0.35);
  const underDesk =
    p.y < DESK_TOP - 0.03
      ? THREE.MathUtils.smoothstep(0.95 - Math.abs(p.x), 0, 0.25) *
        THREE.MathUtils.smoothstep(0.42 - Math.abs(p.z - DESK_Z), 0, 0.2)
      : 0;
  ao *= 1 - 0.55 * underDesk;

  out.copy(albedo).multiply(L).multiplyScalar(ao);
  if (emissive) out.lerp(albedo, emissive);
  return out;
}

function bakeParts(parts: Part[]) {
  const geoms = parts.map(({ g, color, emissive }) => {
    const flat = g.index ? g.toNonIndexed() : g;
    if (flat !== g) g.dispose();
    flat.deleteAttribute("uv");
    flat.computeVertexNormals(); // non-indexed: one normal per face (facets)
    const pos = flat.attributes.position as THREE.BufferAttribute;
    const nor = flat.attributes.normal as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const albedo = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      tmp.p.fromBufferAttribute(pos, i);
      tmp.n.fromBufferAttribute(nor, i);
      bake(tmp.p, tmp.n, albedo, emissive, tmp.c);
      colors[i * 3] = tmp.c.r;
      colors[i * 3 + 1] = tmp.c.g;
      colors[i * 3 + 2] = tmp.c.b;
    }
    flat.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    flat.deleteAttribute("normal");
    return flat;
  });
  const merged = mergeGeometries(geoms)!;
  geoms.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  return merged;
}

/** Both meshes' geometry, built once. */
export function buildRoom() {
  return { room: bakeParts(roomParts()), monitor: bakeParts(monitorParts()) };
}
