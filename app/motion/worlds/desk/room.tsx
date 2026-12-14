"use client";

import { ContactShadows, useGLTF, useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { smooth, type Rig } from "../_kit/rig";
import type { SceneTier } from "../_kit/shell";
import { DESK_Y, LAMP, lampOn, SCREEN, WALL_Z } from "./place";

/**
 * The room around the screen: plaster wall, a window with blinds and the
 * city at night behind them, a walnut desk, the monitor, the keyboard, and
 * a few things that belong on a desk at night: the lamp, a notebook with a
 * pen, a mug on a coaster, a pencil cup, a plant. Few props, lots of dark.
 *
 * Poly Haven, CC0 (public/models/worlds/CREDITS.md): lamp, plant, notebook,
 * stationery (pen, pencil cup, pencils), walnut veneer, painted plaster.
 * Everything else here is procedural.
 */

const MODELS = {
  lamp: "/models/worlds/lamp/desk_lamp_arm_01.gltf",
  plant: "/models/worlds/plant/potted_plant_04.gltf",
  notebook: "/models/worlds/notebook/binder_notebook.gltf",
  stationery: "/models/worlds/stationery/stationery_supplies.gltf",
};

/** A small deterministic random (mulberry32), so renders stay pure. */
function seeded(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One named node of a glTF, cloned, sitting on y = 0 and centred in x/z. */
function piece(scene: THREE.Object3D, name: string, shadows: boolean) {
  const src = scene.getObjectByName(name);
  const g = new THREE.Group();
  if (!src) return g;
  const o = src.clone(true);
  o.position.set(0, 0, 0);
  g.add(o);
  const box = new THREE.Box3().setFromObject(g);
  const c = box.getCenter(new THREE.Vector3());
  o.position.set(-c.x, -box.min.y, -c.z);
  g.traverse((m) => {
    if ((m as THREE.Mesh).isMesh) {
      m.castShadow = shadows;
      m.receiveShadow = true;
    }
  });
  return g;
}

function prepLamp(scene: THREE.Object3D, shadows: boolean) {
  const s = scene.clone(true);
  s.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = shadows;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.name.endsWith("_light")) {
      // Matte black paint instead of the scan's orange: one accent only,
      // and it belongs to the light, not the lamp.
      const black = mat.clone();
      black.map = null;
      black.color.set("#1d1d21");
      black.roughness = 0.55;
      m.material = black;
    } else {
      m.material = new THREE.MeshBasicMaterial({ color: "#000000", toneMapped: false, name: "bulb" });
    }
  });
  return s;
}

function prepTiled(t: Record<string, THREE.Texture>, repeat: [number, number], srgb: string) {
  for (const [k, x] of Object.entries(t)) {
    x.wrapS = x.wrapT = THREE.RepeatWrapping;
    x.repeat.set(...repeat);
    x.anisotropy = 8;
    if (k === srgb) x.colorSpace = THREE.SRGBColorSpace;
  }
}

/** Bulb brightness follows the lamp (brighter than white, so bloom finds it). */
const bulbColor = new THREE.Color("#ffd8a8");
function lightBulb(lamp: THREE.Object3D, k: number) {
  lamp.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
    if (m?.name === "bulb") m.color.copy(bulbColor).multiplyScalar(3 * k + 0.02);
  });
}

export function Props({ rig, tier }: { rig: Rig; tier: SceneTier }) {
  const shadows = tier === "high";
  const lamp = useGLTF(MODELS.lamp);
  const plant = useGLTF(MODELS.plant);
  const notebook = useGLTF(MODELS.notebook);
  const stat = useGLTF(MODELS.stationery);
  const lampScene = useMemo(() => prepLamp(lamp.scene, shadows), [lamp, shadows]);
  const plantScene = useMemo(() => piece(plant.scene, plant.scene.children[0]?.name ?? "", shadows), [plant, shadows]);
  const book = useMemo(() => piece(notebook.scene, "binder_notebook_closed", shadows), [notebook, shadows]);
  const pen = useMemo(() => piece(stat.scene, "stationery_supplies_pen_fancy", shadows), [stat, shadows]);
  const cup = useMemo(() => piece(stat.scene, "stationery_supplies_pencilcup", shadows), [stat, shadows]);
  const pencilA = useMemo(() => piece(stat.scene, "stationery_supplies_pencil_used", false), [stat]);
  const pencilB = useMemo(() => piece(stat.scene, "stationery_supplies_pen_blue", false), [stat]);
  useFrame(() => lightBulb(lampScene, lampOn(rig.intro)));
  return (
    <>
      <primitive object={lampScene} position={[LAMP.base[0], DESK_Y, LAMP.base[1]]} rotation-y={-Math.PI / 2 + 0.25} scale={0.85} />
      <primitive object={plantScene} position={[0.62, DESK_Y, -0.22]} rotation-y={0.6} scale={1.15} />
      {/* A closed notebook in the lamp's pool, a pen across it. */}
      <group position={[-0.33, DESK_Y, 0.13]} rotation-y={0.38}>
        <primitive object={book} />
        <primitive object={pen} position={[0.01, 0.0235, 0.02]} rotation-y={-0.5} />
      </group>
      {/* A pencil cup behind the mug, two pencils standing in it. */}
      <group position={[0.42, DESK_Y, -0.3]} rotation-y={0.4}>
        <primitive object={cup} />
        <primitive object={pencilA} position={[0.005, 0.07, 0]} rotation={[0, 0, Math.PI / 2 - 0.16]} />
        <primitive object={pencilB} position={[-0.008, 0.088, 0.006]} rotation={[0.12, 0.3, Math.PI / 2 + 0.12]} />
      </group>
      <Mug />
    </>
  );
}

/** A dark ceramic mug on a cork coaster, coffee in it catching the lamp. */
function Mug() {
  const body = useMemo(
    () =>
      new THREE.LatheGeometry(
        [
          [0, 0.002],
          [0.033, 0.002],
          [0.0355, 0.006],
          [0.037, 0.088],
          [0.0362, 0.0905],
          [0.0342, 0.0895],
          [0.0335, 0.012],
          [0, 0.01],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        48,
      ),
    [],
  );
  return (
    <group position={[0.38, DESK_Y, 0.15]} rotation-y={-0.9}>
      <mesh position-y={0.002} receiveShadow>
        <cylinderGeometry args={[0.048, 0.048, 0.004, 48]} />
        <meshStandardMaterial color="#3b3029" roughness={1} />
      </mesh>
      <group position-y={0.004}>
        <mesh geometry={body} castShadow receiveShadow>
          <meshStandardMaterial color="#2a2a2d" roughness={0.38} side={THREE.DoubleSide} />
        </mesh>
        <mesh position={[0.037, 0.047, 0]} rotation-z={-Math.PI / 2}>
          <torusGeometry args={[0.021, 0.0052, 10, 28, Math.PI]} />
          <meshStandardMaterial color="#2a2a2d" roughness={0.38} />
        </mesh>
        <mesh position-y={0.074} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.0336, 40]} />
          <meshStandardMaterial color="#060403" roughness={0.45} envMapIntensity={0} />
        </mesh>
      </group>
    </group>
  );
}

/** Desk, wall, floor, window: the shell of the room. */
export function Room({ tier }: { tier: SceneTier }) {
  const shadows = tier === "high";
  const wood = useTexture({
    map: "/models/worlds/desk/walnut_diff.jpg",
    roughnessMap: "/models/worlds/desk/walnut_rough.jpg",
    normalMap: "/models/worlds/desk/walnut_nor_gl.jpg",
  });
  const plaster = useTexture({
    map: "/models/worlds/wall/painted_plaster_wall_diff.jpg",
    roughnessMap: "/models/worlds/wall/painted_plaster_wall_rough.jpg",
    normalMap: "/models/worlds/wall/painted_plaster_wall_nor_gl.jpg",
  });
  useMemo(() => prepTiled(wood, [1.6, 0.8], "map"), [wood]);
  useMemo(() => prepTiled(plaster, [3.5, 1.4], "map"), [plaster]);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0d0f", metalness: 0.3, roughness: 0.55 }), []);
  const corner = useMemo(() => fadeTexture(), []);
  return (
    <>
      {/* Plaster wall, painted near-black; the texture only shows in light. */}
      <mesh position={[0, 1.4, WALL_Z]} receiveShadow>
        <planeGeometry args={[7, 2.8]} />
        <meshStandardMaterial {...plaster} color="#2a2a2e" normalScale={new THREE.Vector2(0.9, 0.9)} />
      </mesh>
      {/* Where wall meets floor: a little baked darkness (ambient occlusion). */}
      <mesh position={[0, 0.2, WALL_Z + 0.002]}>
        <planeGeometry args={[7, 0.4]} />
        <meshBasicMaterial color="black" alphaMap={corner} transparent depthWrite={false} opacity={0.7} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[7, 6]} />
        <meshStandardMaterial color="#0c0c0d" roughness={0.82} />
      </mesh>
      {/* Desk: a walnut top on two dark slab legs. */}
      <mesh position={[0, DESK_Y - 0.0175, -0.04]} receiveShadow castShadow={shadows}>
        <boxGeometry args={[1.7, 0.035, 0.76]} />
        <meshStandardMaterial {...wood} color="#8a7768" roughness={0.72} normalScale={new THREE.Vector2(0.4, 0.4)} />
      </mesh>
      {[-0.78, 0.78].map((x) => (
        <mesh key={x} position={[x, (DESK_Y - 0.035) / 2, -0.04]} material={dark}>
          <boxGeometry args={[0.04, DESK_Y - 0.035, 0.68]} />
        </mesh>
      ))}
      <Window tier={tier} />
      {/* Soft contact shadows under everything on the desk, drawn once. */}
      <ContactShadows
        position={[0, DESK_Y + 0.0006, -0.04]}
        scale={[1.7, 0.76]}
        resolution={tier === "low" ? 256 : 768}
        frames={1}
        blur={2.2}
        far={0.32}
        opacity={0.82}
        color="#000000"
      />
    </>
  );
}

/** A vertical 0→1 alpha ramp (opaque at the bottom). */
function fadeTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createLinearGradient(0, 0, 0, 128);
  grd.addColorStop(0, "#000");
  grd.addColorStop(1, "#fff");
  g.fillStyle = grd;
  g.fillRect(0, 0, 4, 128);
  return new THREE.CanvasTexture(c);
}

/** The city at night, far off and out of focus: a few lit windows, a glow. */
function cityTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 640;
  const g = c.getContext("2d")!;
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, "#05070c");
  sky.addColorStop(0.55, "#0b1020");
  sky.addColorStop(1, "#1a1d2a");
  g.fillStyle = sky;
  g.fillRect(0, 0, 512, 640);
  const r = seeded(11);
  // Building masses, then windows in them, all slightly blurred (far away).
  g.filter = "blur(2px)";
  for (let i = 0; i < 9; i++) {
    const x = r() * 512 - 40;
    const w = 50 + r() * 110;
    const top = 300 + r() * 220;
    g.fillStyle = `rgb(${8 + r() * 6},${9 + r() * 6},${14 + r() * 8})`;
    g.fillRect(x, top, w, 640 - top);
    for (let k = 0; k < 26; k++) {
      if (r() > 0.42) continue;
      const wx = x + 6 + r() * (w - 12);
      const wy = top + 8 + r() * (640 - top - 12);
      const warm = r() > 0.5;
      g.fillStyle = warm ? `rgba(255,${190 + r() * 30},${120 + r() * 40},${0.35 + r() * 0.4})` : `rgba(170,190,255,${0.25 + r() * 0.3})`;
      g.fillRect(wx, wy, 5, 7);
    }
  }
  g.filter = "none";
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft stripes: the blinds' light thrown onto the floor. */
function stripeTexture() {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#000";
  g.fillRect(0, 0, 32, 256);
  g.filter = "blur(3px)";
  g.fillStyle = "#fff";
  for (let y = 4; y < 256; y += 14) g.fillRect(-4, y, 40, 6);
  g.filter = "none";
  // Fade at the far end so the patch has no hard edge.
  const f = g.createLinearGradient(0, 0, 0, 256);
  f.addColorStop(0, "rgba(0,0,0,1)");
  f.addColorStop(0.25, "rgba(0,0,0,0)");
  f.addColorStop(0.75, "rgba(0,0,0,0)");
  f.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = f;
  g.fillRect(0, 0, 32, 256);
  return new THREE.CanvasTexture(c);
}

const WIN = { x: -1.12, y: 1.55, w: 0.62, h: 0.92 };
const SLATS = 30;

function placeSlats(m: THREE.InstancedMesh) {
  const o = new THREE.Object3D();
  for (let i = 0; i < SLATS; i++) {
    o.position.set(0, WIN.h / 2 - 0.02 - (i * (WIN.h - 0.04)) / (SLATS - 1), 0);
    o.rotation.x = 0.62;
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  }
  m.instanceMatrix.needsUpdate = true;
}

function Window({ tier }: { tier: SceneTier }) {
  const city = useMemo(() => cityTexture(), []);
  const stripes = useMemo(() => stripeTexture(), []);
  const slats = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    if (slats.current) placeSlats(slats.current);
  }, []);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: "#151518", roughness: 0.6 }), []);
  const bars: [number, number, number, number][] = [
    [0, WIN.h / 2 + 0.012, WIN.w + 0.05, 0.024],
    [0, -WIN.h / 2 - 0.012, WIN.w + 0.05, 0.024],
  ];
  return (
    <group position={[WIN.x, WIN.y, WALL_Z + 0.004]}>
      {/* The night outside, dim; it lights nothing but itself. */}
      <mesh position-z={-0.002}>
        <planeGeometry args={[WIN.w, WIN.h]} />
        <meshBasicMaterial map={city} color="#9aa3b8" toneMapped={false} />
      </mesh>
      {bars.map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.02]} material={frame}>
          <boxGeometry args={[w, h, 0.05]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[(s * (WIN.w + 0.024)) / 2, 0, 0.02]} material={frame}>
          <boxGeometry args={[0.024, WIN.h, 0.05]} />
        </mesh>
      ))}
      {/* Blinds, tilted half open: the city shows between the slats. */}
      <instancedMesh ref={slats} args={[undefined, undefined, SLATS]} position-z={0.03}>
        <boxGeometry args={[WIN.w - 0.01, 0.0018, 0.03]} />
        <meshStandardMaterial color="#232328" roughness={0.7} />
      </instancedMesh>
      {/* Cold light through the blinds, on the floor (faked, never a light). */}
      {tier !== "low" && (
        <mesh position={[0.05, -WIN.y + 0.002, 0.75]} rotation={[-Math.PI / 2, 0, 0.18]}>
          <planeGeometry args={[0.62, 1.3]} />
          <meshBasicMaterial
            map={stripes}
            color="#5d6f9e"
            transparent
            opacity={0.1}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      )}
    </group>
  );
}

/** Monitor: thin black bezel, an aluminium back and stand, a cable down. */
export function Monitor({ tier }: { tier: SceneTier }) {
  const shadows = tier === "high";
  const geo = useMemo(() => {
    const top = new THREE.Vector3(SCREEN.x, SCREEN.y - 0.03, SCREEN.z - 0.04);
    const foot = new THREE.Vector3(SCREEN.x, DESK_Y + 0.006, SCREEN.z - 0.1);
    const len = top.distanceTo(foot);
    const cable = new THREE.CatmullRomCurve3(
      [
        [SCREEN.x + 0.03, SCREEN.y - 0.1, SCREEN.z - 0.05],
        [SCREEN.x + 0.04, DESK_Y + 0.12, SCREEN.z - 0.075],
        [SCREEN.x + 0.07, DESK_Y + 0.006, SCREEN.z - 0.14],
        [SCREEN.x + 0.14, DESK_Y + 0.004, -0.36],
        [SCREEN.x + 0.19, DESK_Y - 0.03, -0.435],
        [SCREEN.x + 0.22, 0.35, -0.46],
        [SCREEN.x + 0.3, 0.004, -0.49],
      ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    );
    return {
      bezel: new RoundedBoxGeometry(SCREEN.w + 0.012, SCREEN.h + 0.012, 0.007, 3, 0.003),
      back: new RoundedBoxGeometry(SCREEN.w * 0.78, SCREEN.h * 0.72, 0.026, 4, 0.011),
      base: new RoundedBoxGeometry(0.21, 0.006, 0.15, 3, 0.0028),
      neck: new RoundedBoxGeometry(0.046, len, 0.01, 3, 0.004),
      neckAt: top.clone().add(foot).multiplyScalar(0.5),
      neckTilt: Math.atan2(top.z - foot.z, top.y - foot.y),
      cable: new THREE.TubeGeometry(cable, 90, 0.0026, 6, false),
    };
  }, []);
  const alu = useMemo(() => new THREE.MeshStandardMaterial({ color: "#3a3b40", metalness: 0.9, roughness: 0.32 }), []);
  const black = useMemo(() => new THREE.MeshStandardMaterial({ color: "#09090b", metalness: 0.2, roughness: 0.3 }), []);
  return (
    <group>
      <mesh geometry={geo.bezel} position={[SCREEN.x, SCREEN.y, SCREEN.z - 0.0036]} material={black} castShadow={shadows} />
      <mesh geometry={geo.back} position={[SCREEN.x, SCREEN.y + 0.01, SCREEN.z - 0.018]} material={alu} castShadow={shadows} />
      <mesh geometry={geo.neck} position={geo.neckAt} rotation-x={geo.neckTilt} material={alu} castShadow={shadows} />
      <mesh geometry={geo.base} position={[SCREEN.x, DESK_Y + 0.003, SCREEN.z - 0.075]} material={alu} receiveShadow castShadow={shadows} />
      <mesh geometry={geo.cable}>
        <meshStandardMaterial color="#0a0a0b" roughness={0.5} />
      </mesh>
    </group>
  );
}

/** Keyboard rows, in key units (u): every row is 15 u wide. */
const ROWS: number[][] = [
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5],
  [1.75, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.25],
  [2.25, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.75],
  [1.25, 1.25, 1.25, 6.25, 1.25, 1.25, 1.25, 1.25],
];
const U = 0.0192;
const KEY_COUNT = ROWS.reduce((n, r) => n + r.length, 0);

/** Lay the keys out, with the tiniest unevenness a real board has. */
function placeKeys(m: THREE.InstancedMesh) {
  const o = new THREE.Object3D();
  const col = new THREE.Color();
  const r = seeded(7);
  let i = 0;
  ROWS.forEach((row, ri) => {
    let x = -7.5 * U;
    for (const w of row) {
      const mod = w !== 1;
      o.position.set(x + (w * U) / 2, (r() - 0.5) * 0.0003, (ri - 2) * U);
      o.scale.set((w * U - 0.0026) / (U - 0.0026), 1, 1);
      o.rotation.set(0, (r() - 0.5) * 0.004, 0);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      col.set(mod ? "#121215" : "#1a1a1e").multiplyScalar(0.94 + r() * 0.1);
      m.setColorAt(i, col);
      x += w * U;
      i++;
    }
  });
  m.instanceMatrix.needsUpdate = true;
  if (m.instanceColor) m.instanceColor.needsUpdate = true;
}

export function Keyboard({ tier }: { tier: SceneTier }) {
  const keys = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(
    () => ({
      // Bevelled keycaps; the backlight is off.
      cap: new RoundedBoxGeometry(U - 0.0026, 0.0074, U - 0.0026, 2, 0.0019),
      body: new RoundedBoxGeometry(15 * U + 0.014, 0.011, 5 * U + 0.014, 3, 0.004),
    }),
    [],
  );
  useEffect(() => {
    if (keys.current) placeKeys(keys.current);
  }, []);
  return (
    <group position={[0.02, DESK_Y, 0.15]} rotation-y={-0.03}>
      <mesh geometry={geo.body} position-y={0.0055} receiveShadow castShadow={tier === "high"}>
        <meshStandardMaterial color="#2e2f33" metalness={0.85} roughness={0.34} />
      </mesh>
      <instancedMesh ref={keys} args={[geo.cap, undefined, KEY_COUNT]} position-y={0.0138} castShadow={tier === "high"} receiveShadow>
        <meshStandardMaterial roughness={0.55} metalness={0.05} />
      </instancedMesh>
    </group>
  );
}

/** Dust turning slowly in the lamp's beam; only lit while the lamp is on. */
const DUST = 110;
const dustVert = /* glsl */ `
  uniform float uTime;
  uniform float uSize;
  attribute vec4 aSeed;
  varying float vA;
  void main() {
    vec3 p = position;
    p.x += sin(uTime * (0.07 + aSeed.x * 0.08) + aSeed.y * 6.28) * 0.018;
    p.y += sin(uTime * (0.05 + aSeed.z * 0.06) + aSeed.w * 6.28) * 0.014;
    p.z += cos(uTime * (0.06 + aSeed.y * 0.05) + aSeed.x * 6.28) * 0.016;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize * (0.6 + aSeed.z) / -mv.z;
    vA = 0.35 + 0.65 * sin(uTime * (0.3 + aSeed.w) + aSeed.x * 20.0) * 0.5 + 0.5;
  }
`;
const dustFrag = /* glsl */ `
  uniform float uOn;
  uniform vec3 uColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d) * vA * uOn;
    gl_FragColor = vec4(uColor * a, a);
  }
`;

function dustGeometry() {
  const r = seeded(23);
  const head = new THREE.Vector3(...LAMP.head);
  const aim = new THREE.Vector3(...LAMP.target).sub(head);
  const len = aim.length();
  aim.normalize();
  const side = new THREE.Vector3().crossVectors(aim, new THREE.Vector3(0, 0, 1)).normalize();
  const up = new THREE.Vector3().crossVectors(aim, side).normalize();
  const pos = new Float32Array(DUST * 3);
  const seed = new Float32Array(DUST * 4);
  const p = new THREE.Vector3();
  for (let i = 0; i < DUST; i++) {
    const t = 0.1 + r() * 0.66;
    const rad = Math.sqrt(r()) * t * len * 0.42;
    const a = r() * Math.PI * 2;
    p.copy(head)
      .addScaledVector(aim, t * len)
      .addScaledVector(side, Math.cos(a) * rad)
      .addScaledVector(up, Math.sin(a) * rad);
    pos.set([p.x, p.y, p.z], i * 3);
    seed.set([r(), r(), r(), r()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
  return g;
}

function stepDust(m: THREE.ShaderMaterial, time: number, on: number) {
  m.uniforms.uTime!.value = time;
  m.uniforms.uOn!.value = on;
}

export function Dust({ rig }: { rig: Rig }) {
  const geo = useMemo(() => dustGeometry(), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: dustVert,
        fragmentShader: dustFrag,
        uniforms: {
          uTime: { value: 0 },
          uOn: { value: 0 },
          uSize: { value: 2.4 },
          uColor: { value: new THREE.Color("#ffd2a0").multiplyScalar(0.28) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [],
  );
  useFrame((s) => stepDust(mat, rig.reduced ? 0 : s.clock.elapsedTime, smooth(0.2, 0.4, rig.intro)));
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

for (const url of Object.values(MODELS)) useGLTF.preload(url);
