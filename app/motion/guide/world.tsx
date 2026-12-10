"use client";

import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { Stop } from "./tour";

/**
 * The guide's world (prototype). Loaded as its own chunk, only when the
 * guide is switched on: a low-poly path along x with one signed plinth per
 * tour stop, and the Kenney robot (CC0, public/models/guide/CREDITS.md)
 * walking between them.
 *
 * Rendering: one Canvas, frameloop "demand". Frames are requested only
 * while something moves (walking, turning, waving, the camera catching up,
 * a few seconds of idle breathing after arriving); then the loop sleeps
 * until the next stop. Reduced motion: the robot is placed at each stop,
 * facing you, with no walk, turn or wave — one frame per change.
 */

const URL = "/models/guide/robot.glb";
/** Distance between stops along the path. */
export const GAP = 3.4;
const VOID = "#05060a";
const STONE = "#262a34";
const GROUND = "#12141b";
const GOLD = "#f0d9a8";
const HEIGHT = 1.05; // the robot's height in world units
const IDLE_SECONDS = 4.5; // breathing after arrival before the loop sleeps
const WAVE_SECONDS = 1.7;

type Props = {
  stops: Stop[];
  index: number;
  reduced: boolean;
  onArrive: (i: number) => void;
  onCharacter: () => void;
  onReady: () => void;
};

export default function World(props: Props) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.75]}
      camera={{ fov: 24, position: [props.index * GAP, 1.45, 6.6], near: 0.1, far: 40 }}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
    >
      <fog attach="fog" args={[VOID, 7.5, 15]} />
      <hemisphereLight args={["#cdd6e8", "#07080c", 1.25]} />
      <directionalLight position={[3, 6, 5]} intensity={1.7} />
      <Ground count={props.stops.length} />
      {props.stops.map((s, i) => (
        <Marker key={s.id} x={i * GAP} n={i + 1} label={s.sign} active={i === props.index} />
      ))}
      <Suspense fallback={null}>
        <Robot {...props} />
      </Suspense>
    </Canvas>
  );
}

/* ------------------------------------------------------------------ */
/* World pieces                                                        */
/* ------------------------------------------------------------------ */

/** Deterministic pseudo-random in [0, 1): the world is the same every visit. */
function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function Ground({ count }: { count: number }) {
  const span = (count - 1) * GAP;
  const terrain = useMemo(() => {
    const w = span + 22;
    const g = new THREE.PlaneGeometry(w, 10, Math.round(w * 1.4), 12);
    g.rotateX(-Math.PI / 2);
    g.translate(span / 2, 0, -2);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      // Flat along the path, rising into soft low hills behind it.
      const away = Math.max(0, -z - 0.9) + Math.max(0, z - 1.2) * 0.6;
      const y = away * (0.12 + 0.22 * hash(i)) - 0.03 * hash(i + 99);
      p.setXYZ(i, x + (hash(i + 7) - 0.5) * 0.25, y, z + (hash(i + 13) - 0.5) * 0.25);
    }
    const flat = g.toNonIndexed();
    flat.computeVertexNormals();
    g.dispose();
    return flat;
  }, [span]);

  const stones = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const shards = useRef<THREE.InstancedMesh>(null);
  const stoneCount = Math.round((span + 8) / 0.5);
  const rockCount = Math.round(span * 2.2) + 12;
  const shardCount = Math.round(span * 1.2) + 6;

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const sc = new THREE.Vector3();
    for (let i = 0; i < stoneCount; i++) {
      e.set(0, hash(i) * Math.PI, 0);
      const s = 0.85 + hash(i + 3) * 0.3;
      m.compose(v.set(-4 + i * 0.5, 0.0, (hash(i + 5) - 0.5) * 0.12), q.setFromEuler(e), sc.set(s, 1, s));
      stones.current?.setMatrixAt(i, m);
    }
    for (let i = 0; i < rockCount; i++) {
      const x = -6 + hash(i + 21) * (span + 12);
      const z = -1.4 - hash(i + 22) * 3.5;
      const s = 0.08 + hash(i + 23) * 0.28;
      e.set(hash(i + 24) * 3, hash(i + 25) * 3, 0);
      m.compose(v.set(x, s * 0.4 + Math.max(0, -z - 0.9) * 0.18, z), q.setFromEuler(e), sc.set(s, s * 0.7, s));
      rocks.current?.setMatrixAt(i, m);
    }
    for (let i = 0; i < shardCount; i++) {
      const x = -5 + hash(i + 41) * (span + 10);
      const z = -1.2 - hash(i + 42) * 2.6;
      const s = 0.06 + hash(i + 43) * 0.12;
      e.set((hash(i + 44) - 0.5) * 0.6, hash(i + 45) * 3, (hash(i + 46) - 0.5) * 0.6);
      m.compose(v.set(x, s * 1.6 + Math.max(0, -z - 0.9) * 0.16, z), q.setFromEuler(e), sc.set(s, s * 3, s));
      shards.current?.setMatrixAt(i, m);
    }
    for (const r of [stones, rocks, shards]) if (r.current) r.current.instanceMatrix.needsUpdate = true;
  }, [span, stoneCount, rockCount, shardCount]);

  return (
    <group>
      <mesh geometry={terrain}>
        <meshStandardMaterial color={GROUND} roughness={1} flatShading />
      </mesh>
      <instancedMesh ref={stones} args={[undefined, undefined, stoneCount]}>
        <cylinderGeometry args={[0.2, 0.23, 0.05, 6]} />
        <meshStandardMaterial color={STONE} roughness={0.9} flatShading />
      </instancedMesh>
      <instancedMesh ref={rocks} args={[undefined, undefined, rockCount]}>
        <dodecahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#1b1e27" roughness={1} flatShading />
      </instancedMesh>
      <instancedMesh ref={shards} args={[undefined, undefined, shardCount]}>
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial color="#8b93a6" emissive={GOLD} emissiveIntensity={0.08} roughness={0.25} metalness={0.4} flatShading />
      </instancedMesh>
    </group>
  );
}

/** A sign texture: the stop number and its name, drawn once. */
function useSignTexture(n: number, label: string) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 192;
    const g = c.getContext("2d");
    if (g) {
      g.fillStyle = "#0c0e14";
      g.fillRect(0, 0, c.width, c.height);
      g.strokeStyle = "rgba(244,246,250,0.25)";
      g.lineWidth = 4;
      g.strokeRect(6, 6, c.width - 12, c.height - 12);
      g.fillStyle = "rgba(240,217,168,0.9)";
      g.font = "500 34px ui-monospace, SFMono-Regular, Menlo, monospace";
      g.fillText(String(n).padStart(2, "0"), 32, 64);
      g.fillStyle = "#f4f6fa";
      let size = 72;
      do {
        g.font = `600 ${size}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        size -= 4;
      } while (g.measureText(label).width > c.width - 64 && size > 28);
      g.fillText(label, 32, 150);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, [n, label]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

function Marker({ x, n, label, active }: { x: number; n: number; label: string; active: boolean }) {
  const tex = useSignTexture(n, label);
  return (
    <group position={[x + 0.95, 0, -0.75]}>
      {/* plinth */}
      <mesh position={[0, 0.09, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.18, 6]} />
        <meshStandardMaterial color={STONE} roughness={0.85} flatShading />
      </mesh>
      {/* post */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[0.06, 0.9, 0.06]} />
        <meshStandardMaterial color="#3a3f4c" roughness={0.7} />
      </mesh>
      {/* board */}
      <group position={[0, 0.88, 0.05]} rotation={[0, -0.18, 0]}>
        <mesh>
          <boxGeometry args={[1.12, 0.42, 0.04]} />
          <meshStandardMaterial color="#1a1d26" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0, 0.021]}>
          <planeGeometry args={[1.08, 0.405]} />
          <meshBasicMaterial map={tex} toneMapped={false} color={active ? "#ffffff" : "#8a8f9c"} />
        </mesh>
      </group>
      {/* lamp: lit at the current stop */}
      <mesh position={[0, 1.12, 0]}>
        <octahedronGeometry args={[0.07, 0]} />
        <meshBasicMaterial color={active ? GOLD : "#3a3f4c"} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ */
/* The character                                                       */
/* ------------------------------------------------------------------ */

type Clip = "idle" | "walk" | "sprint";

function angleTo(from: number, to: number, maxStep: number) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= maxStep ? to : from + Math.sign(d) * maxStep;
}

function Robot({ index, reduced, onArrive, onCharacter, onReady }: Props) {
  const gltf = useLoader(GLTFLoader, URL);
  const invalidate = useThree((s) => s.invalidate);
  const body = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);

  // Fit to HEIGHT, feet on the ground. Read-only use of the loaded scene.
  const fit = useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const s = HEIGHT / Math.max(0.001, box.max.y - box.min.y);
    return { scale: s, y: -box.min.y * s };
  }, [gltf]);

  const rig = useMemo(() => {
    const mixer = new THREE.AnimationMixer(gltf.scene);
    const actions = {} as Record<Clip, THREE.AnimationAction>;
    for (const name of ["idle", "walk", "sprint"] as Clip[]) {
      const clip = THREE.AnimationClip.findByName(gltf.animations, name);
      if (clip) actions[name] = mixer.clipAction(clip);
    }
    const arm = gltf.scene.getObjectByName("arm-right") ?? null;
    return { mixer, actions, arm, armRest: arm ? arm.quaternion.clone() : null };
  }, [gltf]);

  const st = useRef({
    x: index * GAP,
    target: index * GAP,
    targetIndex: index,
    heading: 0,
    walking: false,
    clip: null as Clip | null,
    wave: WAVE_SECONDS, // seconds into the wave; >= WAVE_SECONDS = not waving
    awakeUntil: 0,
    camX: index * GAP,
    t: 0,
    /** The raised arm's pose, as Euler angles on the arm bone. */
    raise: [0, 0, -1.15] as [number, number, number],
  });

  const play = (clip: Clip, fade: number) => {
    const s = st.current;
    if (s.clip === clip) return;
    const next = rig.actions[clip];
    if (!next) return;
    next.reset().setEffectiveWeight(1).play();
    const prev = s.clip ? rig.actions[s.clip] : null;
    if (prev && fade > 0) prev.crossFadeTo(next, fade, false);
    else if (prev) prev.stop();
    s.clip = clip;
  };

  // First frame: stand at the current stop, facing the visitor.
  useEffect(() => {
    play("idle", 0);
    const s = st.current;
    s.awakeUntil = reduced ? 0 : s.t + IDLE_SECONDS;
    onArrive(s.targetIndex);
    invalidate();
    let a = 0;
    const b = requestAnimationFrame(() => {
      a = requestAnimationFrame(onReady);
    });
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
      rig.mixer.stopAllAction();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mount only
  }, [rig]);

  // A new stop: set the target and wake the loop.
  useEffect(() => {
    const s = st.current;
    s.target = index * GAP;
    s.targetIndex = index;
    if (reduced) {
      s.x = s.target;
      s.camX = s.target;
      s.heading = 0;
      onArrive(index);
    }
    invalidate();
  }, [index, reduced, invalidate, onArrive]);

  // Lab-only handle for posing the robot from a test script (?debug).
  useEffect(() => {
    if (!window.location.search.includes("debug")) return;
    const w = window as unknown as { __guide?: unknown };
    w.__guide = { st: st.current, rig, invalidate };
    return () => {
      delete w.__guide;
    };
  }, [rig, invalidate]);

  useFrame((state, rawDt) => {
    const s = st.current;
    const dt = Math.min(rawDt, 1 / 20);
    s.t += dt;
    let awake = false;

    if (reduced) {
      // Placed, never walked. Hold the idle pose's first frame.
      s.x = s.target;
      s.heading = 0;
      s.camX = s.target;
      play("idle", 0);
      rig.mixer.setTime(0);
    } else {
      const dx = s.target - s.x;
      if (Math.abs(dx) > 0.01) {
        // Turn toward the next stop first, then walk; far stops are run to.
        // The body is cheated a little toward the camera (3/4 view), so the
        // walk reads as a walk and not as a back.
        const want = (dx > 0 ? 1 : -1) * (Math.PI / 2 - 0.5);
        s.heading = angleTo(s.heading, want, 9 * dt);
        const facing = Math.abs(s.heading - want) < 0.35;
        const speed = Math.min(4.2, Math.max(1.5, Math.abs(dx) * 0.9));
        if (facing) s.x += Math.sign(dx) * Math.min(Math.abs(dx), speed * dt);
        const clip: Clip = speed > 2.8 ? "sprint" : "walk";
        play(clip, 0.2);
        rig.actions[clip]?.setEffectiveTimeScale(clip === "walk" ? speed / 1.5 : speed / 3.2);
        s.walking = true;
        s.wave = WAVE_SECONDS;
        awake = true;
      } else {
        if (s.walking) {
          // Arrived: face the visitor, wave, then breathe for a while.
          s.walking = false;
          s.x = s.target;
          s.wave = 0;
          s.awakeUntil = s.t + IDLE_SECONDS;
          onArrive(s.targetIndex);
        }
        play("idle", 0.25);
        s.heading = angleTo(s.heading, 0, 6 * dt);
        if (s.heading !== 0 || s.t < s.awakeUntil) awake = true;
      }
      rig.mixer.update(dt);
    }

    // The wave, layered over the clip: right arm raised out to the side,
    // hand swinging. Reset to rest first so it never accumulates.
    if (rig.arm && rig.armRest) {
      if (!reduced && s.wave < WAVE_SECONDS) {
        s.wave += dt;
        const k = s.wave / WAVE_SECONDS;
        const env = Math.min(1, k * 5) * Math.min(1, (1 - k) * 4);
        const swing = Math.sin(s.wave * 11) * 0.3;
        const [rx, ry, rz] = s.raise;
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * env, ry * env, (rz + swing) * env));
        rig.arm.quaternion.copy(rig.armRest).multiply(q);
        awake = true;
      } else if (!s.clip || !rig.actions[s.clip]?.getClip().tracks.some((t) => t.name.startsWith("arm-right"))) {
        rig.arm.quaternion.copy(rig.armRest);
      }
    }

    if (body.current) {
      body.current.position.x = s.x;
      body.current.rotation.y = s.heading;
    }
    if (shadow.current) shadow.current.position.x = s.x;

    // The camera keeps the robot in the middle of the strip.
    if (!reduced) {
      s.camX = THREE.MathUtils.damp(s.camX, s.x, 5, dt);
      if (Math.abs(s.camX - s.x) > 0.005) awake = true;
    }
    state.camera.position.x = s.camX;
    state.camera.lookAt(s.camX, 0.5, 0);

    if (awake) invalidate();
  });

  const shadowTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    if (g) {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, "rgba(0,0,0,0.65)");
      r.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 64);
    }
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => shadowTex.dispose(), [shadowTex]);

  return (
    <>
      <mesh ref={shadow} rotation={[-Math.PI / 2, 0, 0]} position={[index * GAP, 0.035, 0]}>
        <planeGeometry args={[0.9, 0.9]} />
        <meshBasicMaterial map={shadowTex} transparent depthWrite={false} />
      </mesh>
      <group
        ref={body}
        position={[index * GAP, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          onCharacter();
        }}
        onPointerOver={() => {
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "";
        }}
      >
        {/* An invisible, generous click target: a small robot is hard to hit. */}
        <mesh position={[0, HEIGHT / 2, 0]}>
          <cylinderGeometry args={[0.38, 0.38, HEIGHT * 1.1, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
        <group scale={fit.scale} position={[0, fit.y, 0]}>
          <primitive object={gltf.scene} />
        </group>
      </group>
    </>
  );
}
