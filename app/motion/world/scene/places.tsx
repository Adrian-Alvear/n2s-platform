"use client";

import { Html } from "@react-three/drei";
import { type ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Signature } from "../../kinetic/signature";
import type { Project } from "../../projects";
import type { WorldStop } from "../stops";
import { Drop } from "./island";
import { hash, type Plan, type Tile } from "./plan";
import { easeOut, seg, spring, springDone, W } from "./store";
import { blobTexture, imageTexture, signTexture, tabletTexture } from "./textures";

/** A soft contact shadow: one shared blob texture on a ground quad. */
let blob: THREE.Texture | null = null;
function Blob({ w, d = w, x = 0, z = 0, o = 0.75 }: { w: number; d?: number; x?: number; z?: number; o?: number }) {
  blob ??= blobTexture("rgba(0,0,0,0.85)");
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.012, z]} renderOrder={1}>
      <planeGeometry args={[w, d]} />
      <meshBasicMaterial map={blob} transparent opacity={o} depthWrite={false} />
    </mesh>
  );
}

const GOLD = "#f0d9a8";
const WARM = "#ffb565";
const STONE = "#262a34";
const METAL = "#3a3f4c";
const DARK = "#1a1d26";

/** A texture made once per key, disposed on unmount. */
function useCanvasTexture(make: () => THREE.Texture, key: string) {
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names what `make` draws
  const t = useMemo(() => make(), [key]);
  useEffect(() => () => t.dispose(), [t]);
  return t;
}

const pointer = {
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    document.body.style.cursor = "pointer";
  },
  onPointerOut: () => {
    document.body.style.cursor = "";
  },
};
const click = (fn: () => void) => (e: ThreeEvent<MouseEvent>) => {
  e.stopPropagation();
  fn();
};

function Sign({ label, n, position, rotation = 0, w = 1.1 }: { label: string; n?: string; position: [number, number, number]; rotation?: number; w?: number }) {
  const tex = useCanvasTexture(() => signTexture(label, n), `${label}|${n}`);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh position={[0, 0.45, 0]}>
        <boxGeometry args={[0.06, 0.9, 0.06]} />
        <meshStandardMaterial color={METAL} roughness={0.7} />
      </mesh>
      <mesh position={[0, 0.88, 0.04]}>
        <boxGeometry args={[w + 0.04, w * 0.375 + 0.04, 0.04]} />
        <meshStandardMaterial color={DARK} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.88, 0.062]}>
        <planeGeometry args={[w, w * 0.375]} />
        <meshBasicMaterial map={tex} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** A floating crystal, a nod to the N2S mark: bobs and turns slowly. */
function Crystal({ position, size = 0.35, light = true }: { position: [number, number, number]; size?: number; light?: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!g.current) return;
    const t = W.reduced ? 0 : W.time;
    g.current.position.y = position[1] + Math.sin(t * 1.1) * 0.08;
    g.current.rotation.y = t * 0.35;
  });
  return (
    <group ref={g} position={position}>
      <mesh scale={[size, size * 1.7, size]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#cfd6e6" emissive={GOLD} emissiveIntensity={0.55} roughness={0.15} metalness={0.3} flatShading />
      </mesh>
      {light && !W.light && <pointLight color={WARM} intensity={6} distance={5} decay={1.6} />}
    </group>
  );
}

/* ---------------- Intro: the hero line on a monolith ---------------- */

export function IntroPlace({ plan, stop, onGo }: { plan: Plan; stop: WorldStop; onGo: () => void }) {
  const tex = useCanvasTexture(() => tabletTexture(stop.title, stop.line), stop.id);
  const p = plan.places.intro;
  return (
    <Drop at={1.5}>
      <group position={[p.x, 0, p.z]} onClick={click(onGo)} {...pointer}>
        <Blob w={4.4} d={3.4} o={0.6} />
        <mesh position={[0, 0.12, 0]}>
          <cylinderGeometry args={[1.5, 1.65, 0.24, 6]} />
          <meshStandardMaterial color={STONE} roughness={0.9} flatShading />
        </mesh>
        <group position={[0.1, 1.3, -0.15]} rotation={[-0.05, 0.12, 0]}>
          <mesh>
            <boxGeometry args={[2.5, 1.62, 0.16]} />
            <meshStandardMaterial color="#14161d" roughness={0.5} metalness={0.2} />
          </mesh>
          <mesh position={[0, 0, 0.082]}>
            <planeGeometry args={[2.4, 1.5]} />
            <meshBasicMaterial map={tex} toneMapped={false} />
          </mesh>
        </group>
        <Crystal position={[-1.35, 2.5, 0.2]} />
        <Sign label={stop.sign} position={[1.6, 0, 0.7]} rotation={-0.3} w={0.8} />
      </group>
    </Drop>
  );
}

/* ---------------- Work: a gate, then kiosks ---------------- */

export function WorkGate({ plan, stop, onGo }: { plan: Plan; stop: WorldStop; onGo: () => void }) {
  const tex = useCanvasTexture(() => signTexture(stop.sign, undefined, 512, 160), "gate");
  const p = plan.places.gate;
  return (
    <Drop at={1.8}>
      <group position={[p.x, 0, p.z]} rotation={[0, 0.25, 0]} onClick={click(onGo)} {...pointer}>
        <Blob w={3.0} d={1.0} o={0.55} />
        {[-0.95, 0.95].map((x) => (
          <mesh key={x} position={[x, 0.85, 0]}>
            <boxGeometry args={[0.16, 1.7, 0.16]} />
            <meshStandardMaterial color={METAL} roughness={0.6} />
          </mesh>
        ))}
        <mesh position={[0, 1.78, 0]}>
          <boxGeometry args={[2.3, 0.4, 0.16]} />
          <meshStandardMaterial color={DARK} roughness={0.6} />
        </mesh>
        <mesh position={[0, 1.78, 0.082]}>
          <planeGeometry args={[1.0, 0.31]} />
          <meshBasicMaterial map={tex} toneMapped={false} />
        </mesh>
        {[-0.95, 0.95].map((x) => (
          <mesh key={x} position={[x, 2.06, 0]}>
            <octahedronGeometry args={[0.07, 0]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} />
          </mesh>
        ))}
        {!W.light && <pointLight position={[0, 2.2, 0.6]} color={WARM} intensity={3} distance={4} decay={1.6} />}
      </group>
    </Drop>
  );
}

const SCREEN_W = 1.28;
const SCREEN_H = 0.96;
export const SCREEN_Y = 1.42;

/** A kiosk's picture: the project's real screenshot (cropped to 4:3), or its
 *  name and one-line summary set as type when it has none. */
function useScreenTexture(project: Project) {
  const fallback = useCanvasTexture(() => tabletTexture(project.title, project.summary, 1024, 768), project.slug);
  const [shot, setShot] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!project.shot) return;
    let live = true;
    imageTexture(project.shot.src).then((t) => {
      if (!live) return;
      const c = t.clone();
      const aspect = project.shot!.width / project.shot!.height;
      const r = SCREEN_W / SCREEN_H / aspect;
      if (r < 1) {
        c.repeat.set(r, 1);
        c.offset.set(0, 0);
      } else {
        c.repeat.set(1, 1 / r);
        c.offset.set(0, 1 - 1 / r);
      }
      c.needsUpdate = true;
      setShot(c);
    });
    return () => {
      live = false;
    };
  }, [project]);
  return shot ?? fallback;
}

export function Kiosk({
  plan,
  k,
  stop,
  project,
  active,
  live,
  onGo,
  onOpen,
}: {
  plan: Plan;
  k: number;
  stop: WorldStop;
  project: Project;
  /** The robot is at this kiosk. */
  active: boolean;
  /** Show the live miniature on the screen (DOM, K15's signature stage). */
  live: boolean;
  onGo: () => void;
  onOpen: () => void;
}) {
  const p = plan.kiosks[k]!;
  const tex = useScreenTexture(project);
  const label = useCanvasTexture(() => signTexture(stop.sign, String(k + 1).padStart(2, "0"), 512, 160), `k${stop.id}`);
  const head = useRef<THREE.Group>(null);
  const pic = useRef<THREE.MeshBasicMaterial>(null);
  const lamp = useRef<THREE.MeshBasicMaterial>(null);
  const invalidate = useThree((s) => s.invalidate);

  // Delivery (by the truck): the screen springs up out of the post and
  // powers on. Before that the kiosk is a bare post.
  useFrame(() => {
    const at = W.delivered[k] ?? -1;
    const age = at < 0 ? -1 : W.time - at;
    const h = head.current;
    if (!h || !pic.current) return;
    if (W.reduced) {
      h.scale.setScalar(1);
      h.position.y = SCREEN_Y;
      pic.current.color.setScalar(1);
    } else if (age < 0) {
      h.scale.setScalar(0.0001);
    } else {
      const k2 = spring(age, 13, 0.38);
      h.scale.set(Math.max(0.0001, k2), Math.max(0.0001, k2), 1);
      h.position.y = SCREEN_Y - 0.5 * (1 - k2);
      const power = easeOut(seg(age, 0.35, 0.9));
      const flick = age > 0.35 && age < 0.5 ? 0.5 : 1;
      pic.current.color.setScalar(0.08 + 0.92 * power * flick);
      if (!springDone(age, 13, 0.38) || age < 0.9) invalidate();
    }
    if (lamp.current) lamp.current.color.set(active ? GOLD : METAL);
  });

  return (
    <Drop at={1.55 + k * 0.13}>
    <group position={[p.x, 0, p.z]}>
      <Blob w={1.5} d={1.1} />
      <group onClick={click(onGo)} {...pointer}>
        <mesh position={[0, 0.08, 0]}>
          <cylinderGeometry args={[0.48, 0.54, 0.16, 6]} />
          <meshStandardMaterial color={STONE} roughness={0.85} flatShading />
        </mesh>
        <mesh position={[0, 0.5, 0]}>
          <boxGeometry args={[0.1, 0.9, 0.1]} />
          <meshStandardMaterial color={METAL} roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.62, 0.07]}>
          <planeGeometry args={[0.72, 0.225]} />
          <meshBasicMaterial map={label} toneMapped={false} />
        </mesh>
        <mesh position={[0.32, 0.98, 0]}>
          <octahedronGeometry args={[0.05, 0]} />
          <meshBasicMaterial ref={lamp} color={METAL} toneMapped={false} />
        </mesh>
      </group>
      <group ref={head} position={[0, SCREEN_Y, 0]} scale={0.0001} onClick={click(onOpen)} {...pointer}>
        <mesh>
          <boxGeometry args={[SCREEN_W + 0.1, SCREEN_H + 0.1, 0.07]} />
          <meshStandardMaterial color="#101219" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh position={[0, 0, 0.0365]}>
          <planeGeometry args={[SCREEN_W, SCREEN_H]} />
          <meshBasicMaterial ref={pic} map={tex} toneMapped={false} color="#141414" />
        </mesh>
        {live && (
          <Html
            transform
            distanceFactor={1}
            position={[0, 0, 0.04]}
            zIndexRange={[20, 0]}
            style={{ width: 512, height: 384, pointerEvents: "none" }}
          >
            <div className="wd-mini wd-mini--screen">
              <Signature project={project} />
            </div>
          </Html>
        )}
      </group>
    </group>
    </Drop>
  );
}

/* ---------------- About: a cabin, a desk, a laptop that assembles ---------------- */

function Laptop({ screen }: { screen: THREE.Texture }) {
  const base = useRef<THREE.Group>(null);
  const keys = useRef<THREE.Mesh>(null);
  const lid = useRef<THREE.Group>(null);
  const pic = useRef<THREE.MeshBasicMaterial>(null);
  const invalidate = useThree((s) => s.invalidate);

  // K14's idea, small: the base drops in, the keyboard clicks in, the lid
  // swings up with a springy settle, the screen comes on. Replays on each
  // arrival; reduced motion shows the assembled laptop.
  useFrame(() => {
    const t = W.reduced ? 99 : W.laptop < 0 ? 99 : W.time - W.laptop;
    const b = spring(t, 12, 0.45);
    const kk = spring(t - 0.35, 14, 0.4);
    const l = spring(t - 0.7, 9, 0.38);
    const power = easeOut(seg(t, 1.25, 1.8));
    if (base.current) {
      base.current.position.y = 1.2 * (1 - b);
      base.current.visible = t > 0;
    }
    if (keys.current) {
      keys.current.position.y = 0.035 + 0.5 * (1 - kk);
      keys.current.visible = t > 0.35;
    }
    if (lid.current) lid.current.rotation.x = -0.1 - (1 - l) * 1.45;
    if (pic.current) pic.current.color.setScalar(0.06 + 0.94 * power);
    if (t < 3.2) invalidate();
  });

  return (
    <group ref={base} scale={1.3}>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[0.62, 0.03, 0.42]} />
        <meshStandardMaterial color="#9aa0ad" roughness={0.35} metalness={0.6} />
      </mesh>
      <mesh ref={keys} position={[0, 0.035, 0.02]}>
        <boxGeometry args={[0.54, 0.01, 0.26]} />
        <meshStandardMaterial color="#20232b" roughness={0.8} />
      </mesh>
      <group ref={lid} position={[0, 0.03, -0.2]} rotation={[-0.1, 0, 0]}>
        <mesh position={[0, 0.2, -0.008]}>
          <boxGeometry args={[0.62, 0.4, 0.016]} />
          <meshStandardMaterial color="#9aa0ad" roughness={0.35} metalness={0.6} />
        </mesh>
        <mesh position={[0, 0.2, 0.0015]}>
          <planeGeometry args={[0.56, 0.35]} />
          <meshBasicMaterial ref={pic} map={screen} toneMapped={false} color="#101010" />
        </mesh>
      </group>
    </group>
  );
}

export function AboutPlace({ plan, stop, onGo }: { plan: Plan; stop: WorldStop; onGo: () => void }) {
  const screen = useCanvasTexture(() => tabletTexture(stop.title, stop.line, 1024, 640), `about-${stop.id}`);
  const p = plan.places.about;
  return (
    <Drop at={2.0}>
      <group position={[p.x, 0, p.z]} onClick={click(onGo)} {...pointer}>
        <Blob w={3.6} d={2.8} x={0.3} z={-0.4} o={0.65} />
        {/* cabin */}
        <group position={[0.7, 0, -0.9]} rotation={[0, -0.35, 0]}>
          <mesh position={[0, 0.6, 0]}>
            <boxGeometry args={[1.7, 1.2, 1.3]} />
            <meshStandardMaterial color="#232733" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[0, 1.42, 0]} rotation={[0, 0, Math.PI / 2]} scale={[0.55, 1.0, 1]}>
            <cylinderGeometry args={[0.95, 0.95, 1.5, 3]} />
            <meshStandardMaterial color="#171a22" roughness={0.9} flatShading />
          </mesh>
          <mesh position={[-0.35, 0.68, 0.66]}>
            <planeGeometry args={[0.46, 0.42]} />
            <meshBasicMaterial color={WARM} toneMapped={false} />
          </mesh>
          <mesh position={[0.38, 0.45, 0.66]}>
            <planeGeometry args={[0.36, 0.8]} />
            <meshStandardMaterial color="#12141b" />
          </mesh>
          {!W.light && <pointLight position={[-0.35, 0.8, 1.2]} color={WARM} intensity={4} distance={4.5} decay={1.6} />}
        </group>
        {/* desk with the laptop */}
        <group position={[-0.25, 0, 0.35]}>
          <mesh position={[0, 0.62, 0]}>
            <boxGeometry args={[1.1, 0.05, 0.6]} />
            <meshStandardMaterial color="#3a3226" roughness={0.8} />
          </mesh>
          {[-0.5, 0.5].map((x) =>
            [-0.25, 0.25].map((z) => (
              <mesh key={`${x}${z}`} position={[x, 0.3, z]}>
                <boxGeometry args={[0.05, 0.6, 0.05]} />
                <meshStandardMaterial color="#2a241c" />
              </mesh>
            )),
          )}
          <group position={[0, 0.645, 0]}>
            <Laptop screen={screen} />
          </group>
        </group>
        <Sign label={stop.sign} position={[-1.35, 0, 0.9]} rotation={0.25} w={0.8} />
      </group>
    </Drop>
  );
}

/* ---------------- Contact: a small lighthouse and a postbox ---------------- */

export function ContactPlace({ plan, stop, onGo }: { plan: Plan; stop: WorldStop; onGo: () => void }) {
  const beam = useRef<THREE.Group>(null);
  const p = plan.places.contact;
  useFrame(() => {
    if (beam.current) beam.current.rotation.y = W.reduced ? 0.6 : W.time * 0.6;
  });
  const bands = [0, 1, 2, 3];
  return (
    <Drop at={2.2}>
      <group position={[p.x, 0, p.z]} onClick={click(onGo)} {...pointer}>
        <Blob w={2.6} o={0.65} />
        <mesh position={[0, 0.1, 0]}>
          <cylinderGeometry args={[0.75, 0.85, 0.2, 8]} />
          <meshStandardMaterial color={STONE} roughness={0.9} flatShading />
        </mesh>
        {bands.map((i) => (
          <mesh key={i} position={[0, 0.2 + 0.4 * i + 0.2, 0]}>
            <cylinderGeometry args={[0.42 - i * 0.05, 0.47 - i * 0.05, 0.4, 8]} />
            <meshStandardMaterial color={i % 2 ? "#2a2e39" : "#c9ccd4"} roughness={0.7} flatShading />
          </mesh>
        ))}
        <mesh position={[0, 2.12, 0]}>
          <cylinderGeometry args={[0.22, 0.22, 0.3, 8]} />
          <meshBasicMaterial color={GOLD} toneMapped={false} />
        </mesh>
        <mesh position={[0, 2.38, 0]}>
          <coneGeometry args={[0.32, 0.26, 8]} />
          <meshStandardMaterial color="#20232c" roughness={0.6} flatShading />
        </mesh>
        <group ref={beam} position={[0, 2.12, 0]}>
          <mesh position={[1.6, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.5, 3.2, 16, 1, true]} />
            <meshBasicMaterial color={GOLD} transparent opacity={0.08} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
          </mesh>
        </group>
        <pointLight position={[0, 2.12, 0]} color={WARM} intensity={5} distance={6} decay={1.5} />
        {/* postbox */}
        <group position={[-0.5, 0, 1.05]} rotation={[0, 0.4, 0]}>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[0.05, 0.7, 0.05]} />
            <meshStandardMaterial color={METAL} />
          </mesh>
          <mesh position={[0, 0.78, 0]}>
            <boxGeometry args={[0.24, 0.2, 0.36]} />
            <meshStandardMaterial color="#7a3a2c" roughness={0.6} />
          </mesh>
          <mesh position={[0.13, 0.86, -0.08]}>
            <boxGeometry args={[0.02, 0.16, 0.08]} />
            <meshBasicMaterial color={GOLD} toneMapped={false} />
          </mesh>
        </group>
        <Sign label={stop.sign} position={[-1.35, 0, 0.35]} rotation={0.2} w={0.8} />
      </group>
    </Drop>
  );
}

/* ---------------- Scatter: crystals, rocks, pines; road lamps ---------------- */

export function Scatter({ tiles, plan }: { tiles: Tile[]; plan: Plan }) {
  const crystals = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const pines = useRef<THREE.InstancedMesh>(null);
  const lamps = useRef<THREE.InstancedMesh>(null);
  const posts = useRef<THREE.InstancedMesh>(null);

  const picks = useMemo(() => {
    const ground = tiles.filter((t) => t.kind === "ground");
    const keep = (t: Tile, i: number, p: number) => hash(i * 3.1 + t.x * 7.7 + t.z * 1.3) < p;
    const near = (t: Tile) =>
      [...Object.values(plan.places), ...plan.kiosks].some((q) => (q.x - t.x) ** 2 + (q.z - t.z) ** 2 < 4.5) ||
      (t.z < plan.truckFrom.z + 0.7 && t.z > plan.truckFrom.z - 0.7);
    const free = ground.filter((t) => !near(t));
    const lampAt: THREE.Vector3[] = [];
    const n = Math.floor(plan.roadLength / 2.6);
    for (let i = 1; i < n; i++) {
      const u = i / n;
      const pt = plan.road.getPointAt(u);
      const tg = plan.road.getTangentAt(u);
      const side = i % 2 ? 1 : -1;
      pt.add(new THREE.Vector3(-tg.z, 0, tg.x).multiplyScalar(0.62 * side));
      if (![...Object.values(plan.places), ...plan.kiosks].some((q) => q.distanceTo(pt) < 1.2)) lampAt.push(pt);
    }
    return {
      crystals: free.filter((t, i) => keep(t, i, W.light ? 0.05 : 0.09)),
      rocks: free.filter((t, i) => keep(t, i + 500, W.light ? 0.06 : 0.12)),
      pines: W.light ? [] : free.filter((t, i) => keep(t, i + 900, 0.1) && t.z < 1.5),
      lamps: lampAt,
    };
  }, [tiles, plan]);

  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    picks.crystals.forEach((t, i) => {
      const s = 0.12 + hash(i + 1) * 0.16;
      o.position.set(t.x + (hash(i + 2) - 0.5) * 0.4, t.y + s * 1.2, t.z + (hash(i + 3) - 0.5) * 0.4);
      o.rotation.set((hash(i + 4) - 0.5) * 0.5, hash(i + 5) * 3, (hash(i + 6) - 0.5) * 0.5);
      o.scale.set(s, s * 2.6, s);
      o.updateMatrix();
      crystals.current?.setMatrixAt(i, o.matrix);
    });
    picks.rocks.forEach((t, i) => {
      const s = 0.12 + hash(i + 11) * 0.22;
      o.position.set(t.x + (hash(i + 12) - 0.5) * 0.4, t.y + s * 0.35, t.z + (hash(i + 13) - 0.5) * 0.4);
      o.rotation.set(hash(i + 14) * 3, hash(i + 15) * 3, 0);
      o.scale.set(s, s * 0.7, s);
      o.updateMatrix();
      rocks.current?.setMatrixAt(i, o.matrix);
    });
    picks.pines.forEach((t, i) => {
      const s = 0.5 + hash(i + 21) * 0.5;
      o.position.set(t.x, t.y + 0.55 * s, t.z);
      o.rotation.set(0, hash(i + 22) * 3, 0);
      o.scale.set(s, s, s);
      o.updateMatrix();
      pines.current?.setMatrixAt(i, o.matrix);
    });
    picks.lamps.forEach((p, i) => {
      o.rotation.set(0, 0, 0);
      o.scale.set(1, 1, 1);
      o.position.set(p.x, 0.62, p.z);
      o.updateMatrix();
      lamps.current?.setMatrixAt(i, o.matrix);
      o.position.set(p.x, 0.3, p.z);
      o.updateMatrix();
      posts.current?.setMatrixAt(i, o.matrix);
    });
    for (const r of [crystals, rocks, pines, lamps, posts]) if (r.current) r.current.instanceMatrix.needsUpdate = true;
  }, [picks]);

  return (
    <Drop at={2.4} height={2.5}>
      <instancedMesh ref={crystals} args={[undefined, undefined, Math.max(1, picks.crystals.length)]} count={picks.crystals.length}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8d96aa" emissive={GOLD} emissiveIntensity={0.12} roughness={0.2} metalness={0.4} flatShading />
      </instancedMesh>
      <instancedMesh ref={rocks} args={[undefined, undefined, Math.max(1, picks.rocks.length)]} count={picks.rocks.length}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#1c1f28" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={pines} args={[undefined, undefined, Math.max(1, picks.pines.length)]} count={picks.pines.length}>
        <coneGeometry args={[0.32, 1.1, 6]} />
        <meshStandardMaterial color="#1b2a2a" roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={posts} args={[undefined, undefined, Math.max(1, picks.lamps.length)]} count={picks.lamps.length}>
        <boxGeometry args={[0.04, 0.6, 0.04]} />
        <meshStandardMaterial color={METAL} />
      </instancedMesh>
      <instancedMesh ref={lamps} args={[undefined, undefined, Math.max(1, picks.lamps.length)]} count={picks.lamps.length}>
        <octahedronGeometry args={[0.055, 0]} />
        <meshBasicMaterial color={WARM} toneMapped={false} />
      </instancedMesh>
    </Drop>
  );
}
