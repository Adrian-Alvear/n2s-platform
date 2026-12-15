import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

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
 *
 * room-material.ts mixes them with uniforms: the time of day sets the sky
 * and window colours, the lamp switch scales its channel, hover lifts one
 * object. One program for the whole room.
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

export const LAMP_BULB = new THREE.Vector3(-0.5, 1.1, -1.66);
/** The window, in the left wall: centre (z, y) and size (along z, y). */
export const WINDOW = { z: -1.0, y: 1.6, w: 0.95, h: 1.15 } as const;
/** Sunlight through the window, travelling into the room. */
const SUN_DIR = new THREE.Vector3(1, -1.1, -0.2).normalize();

/** Object ids (aId). Books are BOOK + index. */
export const ID = { room: 0, monitor: 1, lamp: 2, poster: 3, notepad: 4, figure: 5, whiteboard: 6, pane: 9, book: 10 } as const;

/** The whiteboard of the week, on the back wall above the desk. */
export const WHITEBOARD = { x: 0.08, y: 1.9, z: BACK + 0.03, w: 0.78, h: 0.5 } as const;

/** Points the camera, cursor and tests use. */
export const SPOTS = {
  lamp: LAMP_BULB.clone().add(new THREE.Vector3(0.01, 0.07, 0)), // the shade
  poster: new THREE.Vector3(0.95, 1.75, BACK + 0.04),
  notepad: new THREE.Vector3(0.5, DESK_TOP + 0.01, DESK_Z + 0.12),
  shelf: new THREE.Vector3(-1.62, 1.38, BACK + 0.12),
} as const;

/** Dark studio palette (app/motion L1): near-black warm, off-white, one
 *  muted accent. Albedos stay close to that range on purpose. */
const C = {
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
} as const;

type Part = { g: THREE.BufferGeometry; color: string; emit?: number; id?: number };

function place(g: THREE.BufferGeometry, [x, y, z]: [number, number, number], rot?: [number, number, number]) {
  if (rot) {
    g.rotateX(rot[0]);
    g.rotateY(rot[1]);
    g.rotateZ(rot[2]);
  }
  g.translate(x, y, z);
  return g;
}

type Opts = { seg?: [number, number, number]; rot?: [number, number, number]; emit?: number; id?: number };
const box = (w: number, h: number, d: number, at: [number, number, number], color: string, o: Opts = {}): Part => ({
  g: place(new THREE.BoxGeometry(w, h, d, ...(o.seg ?? [1, 1, 1])), at, o.rot),
  color,
  emit: o.emit,
  id: o.id,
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

function roomParts(): Part[] {
  const p: Part[] = [];
  // Shell: floor, back wall, left wall. Subdivided so the baked light pools,
  // the window patch and the corner shadows have vertices to live on.
  p.push({ g: place(new THREE.PlaneGeometry(6, 6, 32, 32), [0.4, 0, 0.6], [-Math.PI / 2, 0, 0]), color: C.floor });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 28, 20), [0.4, 2.2, BACK]), color: C.wall });
  p.push({ g: place(new THREE.PlaneGeometry(6, 4.4, 28, 20), [LEFT, 2.2, 0.6], [0, Math.PI / 2, 0]), color: C.wallLeft });
  p.push(box(2.2, 0.012, 1.5, [0.1, 0.006, -0.75], C.rug, { seg: [12, 1, 8] }));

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
  p.push(box(0.42, 0.018, 0.13, [0.05, DESK_TOP + 0.009, DESK_Z + 0.2], C.bezel));

  // Chair, turned toward the desk: seat, back, post and a star base.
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
    p.push(box(0.3, 0.03, 0.04, at(Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15), C.chairMetal, { rot: [0, -a + turn, 0] }));
  }

  // Shelf on the back wall, left of the desk (the books are their own meshes).
  const sx = -1.45;
  for (const y of [1.25, 1.65]) p.push(box(0.8, 0.03, 0.24, [sx, y, BACK + 0.12], C.shelf, { seg: [6, 1, 2] }));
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
  // Whiteboard: a thin frame and the white surface (its text is HTML).
  const wb = WHITEBOARD;
  p.push(box(wb.w + 0.04, wb.h + 0.04, 0.02, [wb.x, wb.y, BACK + 0.01], C.chairMetal, { id: ID.whiteboard }));
  p.push(box(wb.w, wb.h, 0.006, [wb.x, wb.y, BACK + 0.022], C.board, { id: ID.whiteboard, emit: 0.12 }));
  p.push(box(0.3, 0.012, 0.03, [wb.x + 0.18, wb.y - wb.h / 2 - 0.03, BACK + 0.03], C.chairMetal));
  p.push(box(0.07, 0.012, 0.014, [wb.x + 0.12, wb.y - wb.h / 2 - 0.018, BACK + 0.035], C.lamp));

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
  return p;
}

function lampParts(): Part[] {
  const id = ID.lamp;
  const base = new THREE.Vector3(-0.66, DESK_TOP + 0.02, DESK_Z - 0.06);
  const elbow = new THREE.Vector3(-0.76, DESK_TOP + 0.4, DESK_Z - 0.04);
  const head = new THREE.Vector3(LAMP_BULB.x - 0.03, LAMP_BULB.y + 0.12, LAMP_BULB.z);
  return [
    cyl(0.07, 0.08, 0.025, [-0.62, DESK_TOP + 0.012, DESK_Z - 0.05], C.lamp, { seg: 14, id }),
    rod(base, elbow, 0.022, C.lamp, id),
    rod(elbow, head, 0.022, C.lamp, id),
    cyl(0.035, 0.11, 0.13, [LAMP_BULB.x, LAMP_BULB.y + 0.06, LAMP_BULB.z], C.lamp, { seg: 14, rot: [0, 0, 0.2], id }),
    // The bulb: emissive while the lamp is on (negative = follows the lamp).
    cyl(0.035, 0.035, 0.03, [LAMP_BULB.x, LAMP_BULB.y, LAMP_BULB.z], C.bulb, { seg: 10, emit: -1, id }),
  ];
}

function posterParts(): Part[] {
  const id = ID.poster;
  // A framed print: plain blocks, no mark.
  return [
    box(0.62, 0.8, 0.025, [0.95, 1.75, BACK + 0.013], C.frame, { id }),
    box(0.52, 0.7, 0.01, [0.95, 1.75, BACK + 0.03], C.print, { id }),
    box(0.2, 0.2, 0.004, [0.95, 1.85, BACK + 0.036], C.lamp, { id }),
  ];
}

function notepadParts(): Part[] {
  const id = ID.notepad;
  return [
    box(0.17, 0.012, 0.23, [0.5, DESK_TOP + 0.006, DESK_Z + 0.12], C.notepad, { rot: [0, -0.25, 0], id }),
    box(0.012, 0.012, 0.15, [0.61, DESK_TOP + 0.018, DESK_Z + 0.1], C.pen, { rot: [0, -0.4, 0], id }),
  ];
}

function monitorParts(): Part[] {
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
function bookParts(count: number) {
  const books: { part: Part; spine: THREE.Vector3 }[] = [];
  const t = 0.042;
  const x0 = -1.78;
  for (let i = 0; i < count; i++) {
    const h = 0.2 + ((i * 37) % 7) * 0.011;
    const x = x0 + i * (t + 0.006);
    const z = BACK + 0.12;
    books.push({
      part: box(t, h, 0.17, [x, 1.265 + h / 2, z], C.books[i % C.books.length]!, { id: ID.book + i }),
      spine: new THREE.Vector3(x, 1.265 + h / 2, z + 0.085),
    });
  }
  return books;
}

/** Live studio: a tiny desk with a seated worker, one per shelf slot, on
 *  the upper shelf. Each is built at the origin (the scene places it, so a
 *  worker can bob or lean without rebaking); the lamp dot is separate. */
export const FIGURE_SLOTS = 7;
export const figureSlot = (i: number) => new THREE.Vector3(-1.8 + i * 0.066, 1.665, BACK + 0.13);
function figureParts(): Part[] {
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

export type Channels = { sky: number; ao: number; lamp: number; win: number; glow: number };

/** The light channels at one vertex. Exported for tests. */
export function channels(p: THREE.Vector3, n: THREE.Vector3): Channels {
  const sky = 0.5 + 0.5 * n.y;

  // Desk lamp: a downward cone, a tight pool on the desk.
  const toLamp = tmp.d.copy(LAMP_BULB).sub(p);
  const dl = toLamp.length();
  toLamp.divideScalar(dl || 1);
  const cone = THREE.MathUtils.smoothstep(toLamp.y, 0.1, 0.75); // below the bulb
  const facing = Math.max(0, n.dot(toLamp));
  // A tight pool under the shade, plus a soft spill that warms the walls.
  const lamp = (facing * cone * cone) / (1 + 7 * dl * dl) + (0.12 * facing) / (1 + 2.5 * dl * dl);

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
  const glow = (Math.max(0, n.dot(toScreen)) * front) / (1 + 14 * ds * ds);

  // Occlusion: corners, the floor under the desk, the wall behind it.
  let ao = near(p.y, 5, 0.4) * near(p.z - BACK, 5, 0.35) * near(p.x - LEFT, 5, 0.35);
  const underDesk =
    p.y < DESK_TOP - 0.03
      ? THREE.MathUtils.smoothstep(0.95 - Math.abs(p.x), 0, 0.25) *
        THREE.MathUtils.smoothstep(0.42 - Math.abs(p.z - DESK_Z), 0, 0.2)
      : 0;
  ao *= 1 - 0.55 * underDesk;
  return { sky, ao, lamp, win, glow };
}

const P = new THREE.Vector3();
const N = new THREE.Vector3();
function bakeParts(parts: Part[]) {
  const geoms = parts.map(({ g, color, emit = 0, id = 0 }) => {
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
    const a = new THREE.Color(color);
    for (let i = 0; i < pos.count; i++) {
      P.fromBufferAttribute(pos, i);
      N.fromBufferAttribute(nor, i);
      const c = channels(P, N);
      albedo.set([a.r, a.g, a.b], i * 3);
      l1.set([c.sky, c.ao, c.lamp], i * 3);
      l2.set([c.win, c.glow, emit], i * 3);
    }
    flat.setAttribute("albedo", new THREE.BufferAttribute(albedo, 3));
    flat.setAttribute("aL1", new THREE.BufferAttribute(l1, 3));
    flat.setAttribute("aL2", new THREE.BufferAttribute(l2, 3));
    flat.setAttribute("aId", new THREE.BufferAttribute(ids, 1));
    flat.deleteAttribute("normal");
    return flat;
  });
  const merged = mergeGeometries(geoms)!;
  geoms.forEach((g) => g.dispose());
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  return merged;
}

/** Every mesh's geometry, built once. */
export function buildRoom(bookCount: number) {
  const books = bookParts(bookCount);
  return {
    room: bakeParts(roomParts()),
    monitor: bakeParts(monitorParts()),
    lamp: bakeParts(lampParts()),
    poster: bakeParts(posterParts()),
    notepad: bakeParts(notepadParts()),
    books: books.map((b) => ({ geometry: bakeParts([b.part]), spine: b.spine })),
    figure: bakeFigure(),
  };
}

/** Baked where the middle slot stands (so it is lit like the shelf), then
 *  moved back to the origin for the scene to place per slot. */
function bakeFigure() {
  const at = figureSlot(Math.floor(FIGURE_SLOTS / 2));
  const parts = figureParts();
  parts.forEach((p) => p.g.translate(at.x, at.y, at.z));
  const g = bakeParts(parts);
  g.translate(-at.x, -at.y, -at.z);
  g.computeBoundingSphere();
  return g;
}
