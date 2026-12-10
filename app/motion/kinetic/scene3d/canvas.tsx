"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { Project } from "../../projects";
import { Assemble, Car, Desk, type ModelProps, type ScreenInfo, Ship } from "./models";
import { screenTexture } from "./screen-texture";
import { type Clock, easeOut, END3D, fitScreen, type Kind3D, SCREEN_Y } from "./timeline";

/**
 * The one shared Canvas for K11–K14 (round 13). Loaded lazily (this module
 * is a dynamic import) and mounted only while the stage is on screen; it
 * persists across project and variant switches. frameloop "demand": a
 * driver asks for frames only while an intro runs, so nothing renders once
 * settled. DPR ≤ 1.5. Before the first visible frame of each scene the new
 * programs and the screen texture are warmed (compileAsync, initTexture).
 */
const MODELS: Record<Kind3D, (p: ModelProps) => React.ReactNode> = {
  desk: Desk,
  car: Car,
  ship: Ship,
  assemble: Assemble,
};
/** Where the camera starts, relative to its settled spot. */
const FROM: Record<Kind3D, [number, number, number]> = {
  desk: [1.6, 1.1, 2.6],
  car: [-1.4, 0.35, 1.2],
  ship: [0.9, -0.5, 2.2],
  assemble: [0, 1.3, 2.6],
};
/** What each scene needs in frame beyond the screen: extra width/height and
 *  where the framed area's centre sits relative to the screen's centre. */
const FRAME: Record<Kind3D, { pw: number; ph: number; ox: number; oy: number }> = {
  desk: { pw: 0.32, ph: 0.32, ox: 0, oy: 0 },
  car: { pw: 1.6, ph: 0.6, ox: 0.6, oy: -0.2 },
  ship: { pw: 0.32, ph: 0.85, ox: 0, oy: 0.36 },
  assemble: { pw: 0.32, ph: 0.32, ox: 0, oy: 0 },
};
const LIFT: Record<Kind3D, number> = { desk: 0.07, car: 0.04, ship: 0.03, assemble: 0.12 };

const target = new THREE.Vector3();
function aim(camera: THREE.Camera, x: number, y: number, z: number, tx: number, ty: number) {
  camera.position.set(x, y, z);
  camera.lookAt(target.set(tx, ty, 0));
}

function CameraRig({ kind, info, clock }: { kind: Kind3D; info: ScreenInfo; clock: RefObject<Clock> }) {
  useFrame(({ camera, size }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const aspect = size.width / Math.max(1, size.height);
    const f = FRAME[kind];
    const half = Math.max((info.h + f.ph) / 2, (info.w + f.pw) / 2 / aspect) * 1.12;
    const dist = half / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const lift = LIFT[kind];
    const n = Math.hypot(lift, 1);
    const k = easeOut(clock.current?.t ?? 0, 0, END3D[kind] * 0.95);
    const [fx, fy, fz] = FROM[kind];
    const ty = SCREEN_Y + f.oy;
    aim(camera, f.ox + fx * (1 - k), ty + (dist * lift) / n + fy * (1 - k), dist / n + fz * (1 - k), f.ox, ty);
  });
  return null;
}

function Scene({ project, kind, onReady }: { project: Project; kind: Kind3D; onReady: () => void }) {
  const { gl, scene, camera, invalidate } = useThree();
  const clock = useRef<Clock>({ t: 0 });
  const [info, setInfo] = useState<ScreenInfo | null>(null);

  useEffect(() => {
    let dead = false;
    void screenTexture(project).then((tex) => {
      if (dead) return;
      const c = tex.image as HTMLCanvasElement;
      setInfo({ tex, ...fitScreen(c.width / c.height) });
    });
    return () => {
      dead = true;
    };
  }, [project]);

  // The driver: warm up, then request frames until the intro ends.
  useEffect(() => {
    if (!info) return;
    const end = END3D[kind];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    let dead = false;
    const c = clock.current;
    c.t = reduced ? end : 0;
    void (async () => {
      gl.initTexture(info.tex);
      await gl.compileAsync(scene, camera);
      if (dead) return;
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
  }, [info, kind, gl, scene, camera, invalidate, onReady]);

  if (!info) return null;
  const Model = MODELS[kind];
  return (
    <>
      <CameraRig kind={kind} info={info} clock={clock} />
      <Model info={info} clock={clock} />
    </>
  );
}

export default function Scene3D(props: { project: Project; kind: Kind3D; onReady: () => void }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      camera={{ fov: 30, near: 0.1, far: 60, position: [0, 0.4, 6] }}
    >
      <hemisphereLight args={["#fff4e6", "#1c1c20", 1.7]} />
      <directionalLight position={[-3, 4, 5]} intensity={1.8} />
      <Scene {...props} />
    </Canvas>
  );
}
