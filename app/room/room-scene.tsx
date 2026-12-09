"use client";

import { Html } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildRoom, SCREEN } from "./room-geometry";
import type { RoomProject } from "./room-entry";

/**
 * The studio corner (loaded only after "Enter the studio", via next/dynamic).
 *
 * Perf rules (docs/perf.md, the film's lessons): frameloop "demand" — a
 * frame is drawn only while the camera eases or the pointer moves it; DPR
 * capped at 1.5; lighting baked into vertex colours, so every surface is one
 * MeshBasicMaterial program and there are no lights or shadows; the scene is
 * hidden until that program is compiled (compileAsync), then revealed after
 * its first real frame; no post-processing.
 */
export type View = "wide" | "screen";

const FOV = 32;
const WIDE = {
  pos: new THREE.Vector3(2.55, 1.85, 2.15),
  target: new THREE.Vector3(-0.3, 0.92, -1.6),
};
const FLY_SECONDS = 1.15;

/** Wide view, backed off on tall screens so the corner still fits. */
function widePose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  target.copy(WIDE.target);
  const back = Math.max(1, Math.pow(1.4 / aspect, 0.6));
  pos.copy(WIDE.pos).sub(WIDE.target).multiplyScalar(back).add(WIDE.target);
}

/** Face the screen, close enough that it fills most of the view. */
function screenPose(aspect: number, pos: THREE.Vector3, target: THREE.Vector3) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const dist = Math.max((SCREEN.height * 1.18) / 2 / t, (SCREEN.width * 1.08) / 2 / (t * aspect));
  target.copy(SCREEN.center);
  pos.copy(SCREEN.center).add(new THREE.Vector3(0, 0, dist));
}

/** Pointer cursor over the monitor (kept outside the component: the
 *  renderer's canvas is mutable by design, which the hooks lint can't see). */
const setCursor = (el: HTMLElement, c: string) => {
  el.style.cursor = c;
};

const ease = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function Room({
  view,
  reduced,
  projects,
  screenPx,
  onReady,
  onArrive,
  onPickScreen,
}: {
  view: View;
  reduced: boolean;
  projects: RoomProject[];
  screenPx: number;
  onReady: () => void;
  onArrive: (v: View) => void;
  onPickScreen: () => void;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const root = useRef<THREE.Group>(null);
  const geo = useMemo(() => buildRoom(), []);
  const material = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true }), []);
  useEffect(
    () => () => {
      geo.room.dispose();
      geo.monitor.dispose();
      material.dispose();
    },
    [geo, material],
  );

  // Warm-up: compile the one program while the scene is hidden, then show
  // it and reveal the canvas after the first frame that actually drew it.
  const firstFrame = useRef(false);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    let cancelled = false;
    // compile() only walks visible objects and runs synchronously at the
    // start of compileAsync, so the group is visible for that call alone; a
    // frame drawn meanwhile would otherwise compile on the main thread.
    r.visible = true;
    const done = gl.compileAsync(scene, camera);
    r.visible = false;
    done.then(() => {
      if (cancelled) return;
      r.visible = true;
      firstFrame.current = true;
      invalidate();
    });
    return () => {
      cancelled = true;
    };
  }, [gl, scene, camera, invalidate]);

  // Camera flight between the two poses. `from` is wherever the camera is
  // when the view changes, so a reversal mid-flight never jumps.
  const fly = useRef({
    t: 1,
    view,
    fromPos: new THREE.Vector3(),
    fromTarget: new THREE.Vector3(),
    target: new THREE.Vector3().copy(WIDE.target),
    arrived: view,
  });
  const goalPos = useMemo(() => new THREE.Vector3(), []);
  const goalTarget = useMemo(() => new THREE.Vector3(), []);
  useEffect(() => {
    const f = fly.current;
    if (f.view === view) return;
    f.view = view;
    f.fromPos.copy(camera.position);
    f.fromTarget.copy(f.target);
    f.t = reduced ? 1 : 0; // reduced motion: an instant cut
    invalidate();
  }, [view, reduced, camera, invalidate]);

  // Mouse parallax on the wide view only, eased in the frame loop.
  const par = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  useEffect(() => {
    if (reduced) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      par.current.tx = (e.clientX / innerWidth - 0.5) * 2;
      par.current.ty = (e.clientY / innerHeight - 0.5) * 2;
      invalidate();
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, [reduced, invalidate]);

  const side = useMemo(() => new THREE.Vector3(), []);
  useFrame((state, dt) => {
    const cam = state.camera;
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(onReady);
    }
    const f = fly.current;
    const aspect = state.size.width / state.size.height;
    if (f.view === "wide") widePose(aspect, goalPos, goalTarget);
    else screenPose(aspect, goalPos, goalTarget);

    let moving = false;
    if (f.t < 1) {
      f.t = Math.min(1, f.t + Math.min(dt, 0.05) / FLY_SECONDS);
      const k = ease(f.t);
      cam.position.lerpVectors(f.fromPos, goalPos, k);
      f.target.lerpVectors(f.fromTarget, goalTarget, k);
      moving = f.t < 1;
    } else {
      cam.position.copy(goalPos);
      f.target.copy(goalTarget);
    }
    if (!moving && f.arrived !== f.view) {
      f.arrived = f.view;
      onArrive(f.view);
    }

    // Parallax fades out as the camera leaves the wide view.
    const p = par.current;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 5);
    p.x += (p.tx - p.x) * k;
    p.y += (p.ty - p.y) * k;
    const amount = f.view === "wide" ? (f.t < 1 ? ease(f.t) : 1) : f.t < 1 ? 1 - ease(f.t) : 0;
    if (amount > 0) {
      side.set(1, 0, -1).normalize();
      cam.position.addScaledVector(side, p.x * 0.12 * amount);
      cam.position.y -= p.y * 0.07 * amount;
    }
    cam.lookAt(f.target);
    if (moving || Math.abs(p.tx - p.x) + Math.abs(p.ty - p.y) > 1e-3) invalidate();
  });

  const live = view === "screen";
  const screenH = Math.round(screenPx / (SCREEN.width / SCREEN.height));
  return (
    <group ref={root} visible={false}>
      <mesh geometry={geo.room} material={material} />
      <mesh
        geometry={geo.monitor}
        material={material}
        onClick={(e) => {
          e.stopPropagation();
          onPickScreen();
        }}
        onPointerOver={() => {
          if (view === "wide") setCursor(gl.domElement, "pointer");
        }}
        onPointerOut={() => {
          setCursor(gl.domElement, "");
        }}
      />
      <Html
        transform
        position={[SCREEN.center.x, SCREEN.center.y, SCREEN.center.z + 0.0015]}
        distanceFactor={(SCREEN.width * 400) / screenPx}
        zIndexRange={[5, 0]}
        pointerEvents={live ? "auto" : "none"}
      >
        <div
          className="room-screen"
          data-compact={screenPx < 900 ? "" : undefined}
          style={{ width: screenPx, height: screenH }}
          inert={!live}
          aria-hidden={!live}
        >
          <p className="room-screen-head">
            <span>Projects</span>
            <span>{projects.length} records</span>
          </p>
          <ol className="room-screen-list">
            {projects.map((p, i) => (
              <li key={p.slug}>
                {/* A plain link: drei's Html is a separate React root, outside the router. */}
                <a href={`/motion/${p.slug}`}>
                  <span className="room-screen-num">{String(i + 1).padStart(2, "0")}</span>
                  <span className="room-screen-title">{p.title}</span>
                  <span className="room-screen-summary">{p.summary}</span>
                </a>
              </li>
            ))}
          </ol>
        </div>
      </Html>
    </group>
  );
}

export default function RoomScene(props: Parameters<typeof Room>[0]) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: FOV, near: 0.05, far: 30, position: WIDE.pos.toArray() }}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      onCreated={({ gl }) => gl.setClearColor("#0e0e0c")}
    >
      <Room {...props} />
    </Canvas>
  );
}
