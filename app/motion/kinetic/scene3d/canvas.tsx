"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Project } from "../../projects";
import { Laptop, LAPTOP_END } from "./laptop";
import { type Media, mediaFor, stillTexture } from "./media";
import { Desk, type ScreenInfo, Ship } from "./models";
import { Film, FILM_END } from "./film";
import { Fog, FOG_END } from "./fog";
import { Truck, TRUCK_END } from "./truck";
import { type Clock, easeOut, END3D, fitScreen, type Kind3D, SCREEN_Y } from "./timeline";

/**
 * The one shared Canvas for K11–K14. Loaded lazily (a dynamic import) and
 * mounted only while the stage is on screen; it persists across project and
 * variant switches. frameloop "demand": a driver asks for frames only while
 * an intro runs, so nothing renders once settled (a playing video asks for
 * a frame per video frame, nothing more). DPR ≤ 1.5. Before the first
 * visible frame of each scene its programs and textures are warmed
 * (compileAsync, initTexture).
 *
 * K11 desk and K13 ship are round 13's; K12 truck and K14 laptop were
 * rebuilt in round 14 (clay materials, a local Lightformer environment,
 * springs, the shared ScreenSurface that takes an image or a video).
 */
const END: Record<Kind3D, number> = { ...END3D, car: TRUCK_END, assemble: LAPTOP_END, film: FILM_END, fog: FOG_END };
/** Kinds whose programs are already linked: later switches skip the
 *  hidden warm-up frame, so the stage never blanks between projects. */
const warmed = new Set<Kind3D>();

/** Round 13 camera for K11/K13: eases from FROM to a fitted front view. */
const FROM: Record<"desk" | "ship", [number, number, number]> = { desk: [1.6, 1.1, 2.6], ship: [0.9, -0.5, 2.2] };
const FRAME = { desk: { pw: 0.32, ph: 0.32, ox: 0, oy: 0 }, ship: { pw: 0.32, ph: 0.85, ox: 0, oy: 0.36 } };
const LIFT = { desk: 0.07, ship: 0.03 };
const target = new THREE.Vector3();
function aim(camera: THREE.Camera, x: number, y: number, z: number, tx: number, ty: number) {
  camera.position.set(x, y, z);
  camera.lookAt(target.set(tx, ty, 0));
}
function CameraRig({ kind, info, clock }: { kind: "desk" | "ship"; info: ScreenInfo; clock: RefObject<Clock> }) {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const f = FRAME[kind];
    const half = Math.max((info.h + f.ph) / 2, (info.w + f.pw) / 2 / aspect) * 1.12;
    const dist = half / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const lift = LIFT[kind];
    const n = Math.hypot(lift, 1);
    const k = easeOut(clock.current?.t ?? 0, 0, END[kind] * 0.95);
    const [fx, fy, fz] = FROM[kind];
    const ty = SCREEN_Y + f.oy;
    aim(cam, f.ox + fx * (1 - k), ty + (dist * lift) / n + fy * (1 - k), dist / n + fz * (1 - k), f.ox, ty);
  });
  return null;
}

/**
 * Round 14 warm-up, one material per task. Without the parallel-compile
 * extension (Safari, ANGLE on many GPUs) compileAsync still links shaders
 * synchronously on first use, all at once: K12 measured one 600 ms task.
 * Here each distinct material is compiled and its link forced
 * (getUniforms on the new program) in its own task, so the cost arrives in small pieces.
 */
const nextTask = () => new Promise<void>((r) => setTimeout(r, 0));
const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));
type Linkable = { currentProgram?: { getUniforms(): unknown } };
async function warm(gl: THREE.WebGLRenderer, root: THREE.Object3D, camera: THREE.Camera, scene: THREE.Scene, alive: () => boolean) {
  const seen = new Set<string>();
  const list: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = (o as THREE.Mesh).material;
    if (!m || Array.isArray(m)) return;
    const key = m.uuid + ((o as THREE.InstancedMesh).isInstancedMesh ? ":i" : "");
    if (seen.has(key)) return;
    seen.add(key);
    list.push(o as THREE.Mesh);
  });
  for (const mesh of list) {
    if (!alive()) return;
    const was = mesh.visible;
    mesh.visible = true;
    await gl.compileAsync(mesh, camera, scene);
    mesh.visible = was;
    // Force the link of whatever compile just created (cached afterwards).
    for (const prog of (gl.info.programs ?? []) as Linkable["currentProgram"][]) prog?.getUniforms();
    await nextTask();
  }
}
function show(o: THREE.Object3D | null, v: boolean) {
  if (o) o.visible = v;
}

/** Round 14 lighting: a small local studio (no network HDR) plus one key. */
function Studio() {
  return (
    <>
      <Environment resolution={64} frames={1} environmentIntensity={0.9}>
        <Lightformer form="rect" intensity={2.2} position={[0, 5, 1]} rotation={[Math.PI / 2, 0, 0]} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={1.4} color="#ffe6cc" position={[-5, 2, 3]} rotation={[0, Math.PI / 2.5, 0]} scale={[4, 3, 1]} />
        <Lightformer form="rect" intensity={0.9} color="#cfe6ff" position={[5, 1.5, -2]} rotation={[0, -Math.PI / 2, 0]} scale={[3, 3, 1]} />
      </Environment>
      <directionalLight position={[-3, 5, 4]} intensity={1.1} />
    </>
  );
}

type SceneProps = { project: Project; projects: Project[]; index: number; kind: Kind3D; onReady: () => void };
function Scene({ project, projects, index, kind, onReady }: SceneProps) {
  const { gl, scene, camera, invalidate } = useThree();
  const clock = useRef<Clock>({ t: 0 });
  const holder = useRef<THREE.Group>(null);
  const media = useMemo<Media>(() => mediaFor(project), [project]);
  const [still, setStill] = useState<{ media: Media; tex: THREE.Texture | null } | null>(null);

  useEffect(() => {
    let dead = false;
    void stillTexture(media).then((tex) => {
      if (!dead) setStill({ media, tex });
    });
    return () => {
      dead = true;
    };
  }, [media]);
  // Keep showing the last loaded scene while the next image loads, so a
  // switch never unmounts the environment, shadows or geometry.
  const loaded = still;

  // The driver: warm up, then request frames until the intro ends.
  useEffect(() => {
    if (!loaded || loaded.media !== media) return;
    const end = END[kind];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    let dead = false;
    const c = clock.current;
    c.t = reduced ? end : 0;
    void (async () => {
      // One hidden frame first, so the environment exists before compiling
      // (materials compiled without it would recompile when it appears).
      if (!warmed.has(kind)) {
        show(holder.current, false);
        invalidate();
        await nextFrame();
        if (dead || !holder.current) return;
        if (loaded.tex) gl.initTexture(loaded.tex);
        await warm(gl, holder.current, camera, scene, () => !dead);
        if (dead) return;
        warmed.add(kind);
      } else if (loaded.tex) gl.initTexture(loaded.tex);
      show(holder.current, true);
      invalidate();
      onReady();
      if (reduced) return;
      const tick = (now: number) => {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
        last = now;
        c.t = Math.min(end, c.t + dt);
        invalidate();
        if (c.t < end) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    })();
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
    };
  }, [loaded, media, kind, gl, scene, camera, invalidate, onReady]);

  if (!loaded) return null;
  if (kind === "film" || kind === "fog") {
    return (
      <>
        <hemisphereLight args={["#fff4e6", "#1c1c20", 1.4]} />
        <directionalLight position={[-3, 4, 5]} intensity={1.2} />
        <group ref={holder} visible={false}>
          {kind === "film" ? (
            <Film media={loaded.media} still={loaded.tex} clock={clock} />
          ) : (
            <Fog projects={projects} index={index} clock={clock} />
          )}
        </group>
      </>
    );
  }
  if (kind === "assemble" || kind === "car") {
    const Model = kind === "assemble" ? Laptop : Truck;
    return (
      <>
        <Studio />
        <group ref={holder} visible={false}>
          <Model media={loaded.media} still={loaded.tex} clock={clock} />
        </group>
      </>
    );
  }
  if (!loaded.tex) return null;
  const img = loaded.tex.image as { width: number; height: number };
  const info: ScreenInfo = { tex: loaded.tex, ...fitScreen(img.width / img.height) };
  const Model = kind === "desk" ? Desk : Ship;
  return (
    <>
      <hemisphereLight args={["#fff4e6", "#1c1c20", 1.7]} />
      <directionalLight position={[-3, 4, 5]} intensity={1.8} />
      <CameraRig kind={kind} info={info} clock={clock} />
      <group ref={holder} visible={false}>
        <Model info={info} clock={clock} />
      </group>
    </>
  );
}

export default function Scene3D(props: SceneProps) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 30, near: 0.1, far: 80, position: [0, 0.4, 6] }}
    >
      <Scene {...props} />
    </Canvas>
  );
}
