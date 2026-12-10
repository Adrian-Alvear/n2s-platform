"use client";

import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { MAT, screenMaterial } from "./materials";
import { type Clock, easeOut, easeOutBack, END3D, mix, powerOn, SCREEN_Y, seg } from "./timeline";

/**
 * The procedural models for K11 and K13 (round 13; K12 and K14 moved to
 * truck.tsx and laptop.tsx in round 14). Each is built around
 * the screen (centre at SCREEN_Y, size w × h at the screenshot's aspect)
 * from named parts, so a Blender GLB could later replace a part or a whole
 * model without touching the timelines. Motion is applied in useFrame from
 * clock.t through small helpers outside the components.
 */
export type ScreenInfo = { tex: THREE.Texture; w: number; h: number };
export type ModelProps = { info: ScreenInfo; clock: RefObject<Clock> };

// ---- helpers (outside components: the React compiler forbids mutating
// memoised values inside them) ------------------------------------------------
function setXYZ(o: THREE.Object3D | null, x: number, y: number, z: number) {
  o?.position.set(x, y, z);
}
function setRot(o: THREE.Object3D | null, x: number, y: number, z: number) {
  o?.rotation.set(x, y, z);
}
function setScale(o: THREE.Object3D | null, x: number, y: number, z = 1) {
  o?.scale.set(x, y, z);
}
function setGlow(m: THREE.MeshBasicMaterial, k: number, opacity = 1) {
  m.color.setScalar(k);
  m.opacity = opacity;
}
function setOpacity(m: THREE.Material, o: number) {
  m.opacity = o;
}
function useScreenMat(tex: THREE.Texture) {
  const mat = useMemo(() => screenMaterial(), []);
  useMemo(() => bindMap(mat, tex), [mat, tex]);
  return mat;
}
function bindMap(m: THREE.MeshBasicMaterial, tex: THREE.Texture) {
  m.map = tex;
  m.needsUpdate = true;
}
const t = (c: RefObject<Clock>) => c.current?.t ?? 0;

/** Screen + its black "off" backing, the part every model shares. */
function Screen({ info, mat, screenRef, z = 0 }: { info: ScreenInfo; mat: THREE.Material; screenRef: RefObject<THREE.Mesh | null>; z?: number }) {
  return (
    <>
      <mesh position={[0, SCREEN_Y, z - 0.004]} material={MAT.off}>
        <planeGeometry args={[info.w, info.h]} />
      </mesh>
      <mesh ref={screenRef} position={[0, SCREEN_Y, z]} material={mat}>
        <planeGeometry args={[info.w, info.h]} />
      </mesh>
    </>
  );
}

// ---- K11 desk -------------------------------------------------------------------
export function Desk({ info, clock }: ModelProps) {
  const { w, h } = info;
  const screen = useRef<THREE.Mesh>(null);
  const mat = useScreenMat(info.tex);
  const bezel = useMemo(() => new RoundedBoxGeometry(w + 0.12, h + 0.12, 0.06, 2, 0.025), [w, h]);
  const bottom = SCREEN_Y - h / 2 - 0.06;
  const deskTop = bottom - 0.3;
  const neck = bottom - deskTop;
  useFrame(() => {
    const p = powerOn(t(clock), 0.85);
    setScale(screen.current, p.sx, p.sy);
    setGlow(mat, p.glow);
  });
  return (
    <group name="desk">
      <mesh name="desk-top" position={[0, deskTop - 0.04, 0.35]} material={MAT.wood}>
        <boxGeometry args={[4.4, 0.08, 2.1]} />
      </mesh>
      <mesh name="monitor-bezel" geometry={bezel} material={MAT.body} position={[0, SCREEN_Y, -0.035]} />
      <Screen info={info} mat={mat} screenRef={screen} />
      <mesh name="monitor-neck" position={[0, deskTop + neck / 2, -0.1]} material={MAT.body}>
        <boxGeometry args={[0.09, neck, 0.06]} />
      </mesh>
      <mesh name="monitor-foot" position={[0, deskTop + 0.0125, -0.06]} material={MAT.body}>
        <boxGeometry args={[0.55, 0.025, 0.32]} />
      </mesh>
      <mesh name="keyboard" position={[0, deskTop + 0.016, 0.6]} material={MAT.bodyLight}>
        <boxGeometry args={[1.1, 0.032, 0.32]} />
      </mesh>
      <mesh name="mug" position={[1.15, deskTop + 0.08, 0.4]} material={MAT.accent}>
        <cylinderGeometry args={[0.07, 0.065, 0.16, 20]} />
      </mesh>
    </group>
  );
}

// ---- K13 spaceship + hologram ---------------------------------------------------
function holo(frame: THREE.Group | null, panel: THREE.Mesh | null, sy: number) {
  setScale(frame, 1, sy);
  setScale(panel, 1, sy);
}
export function Ship({ info, clock }: ModelProps) {
  const { w, h } = info;
  const ship = useRef<THREE.Group>(null);
  const screen = useRef<THREE.Mesh>(null);
  const frame = useRef<THREE.Group>(null);
  const mat = useScreenMat(info.tex);
  const shipY = SCREEN_Y + h / 2 + 0.5;
  const beamH = shipY - 0.12 - SCREEN_Y;
  const end = END3D.ship;
  const beamGeo = useMemo(
    () => new THREE.CylinderGeometry(0.04, Math.max(w, h) * 0.5, beamH, 28, 1, true),
    [w, h, beamH],
  );
  useFrame(() => {
    const k = t(clock);
    const fly = easeOut(k, 0, 1.6);
    const bob = 0.045 * Math.sin(k * 3.2) * (1 - seg(k, 1.6, end));
    setXYZ(ship.current, mix(3.6, 0, fly), mix(2.4, shipY, fly) + bob, mix(-3.2, -0.35, fly));
    setRot(ship.current, mix(0.25, 0, fly), mix(-0.9, 0, fly), mix(-0.7, 0, fly) + bob * 0.6);
    setOpacity(MAT.beam, seg(k, 1.25, 1.55) * mix(0.24, 0.09, seg(k, 1.8, end)));
    const sy = Math.max(0.001, easeOutBack(k, 1.45, 2.0));
    holo(frame.current, screen.current, sy);
    const flick = k < 1.45 ? 0 : 0.8 + 0.2 * Math.cos((k - 1.45) * 40) * (1 - seg(k, 1.45, 2.3));
    setGlow(mat, flick, k < 1.45 ? 0 : 1);
  });
  const fw = 0.012;
  return (
    <group name="ship-scene">
      <group ref={ship} name="ship">
        <mesh name="hull" scale={[0.3, 0.11, 0.62]} material={MAT.accent}>
          <sphereGeometry args={[1, 28, 14]} />
        </mesh>
        <mesh name="cockpit" position={[0, 0.07, 0.18]} scale={[0.12, 0.07, 0.18]} material={MAT.glass}>
          <sphereGeometry args={[1, 20, 10]} />
        </mesh>
        <mesh name="wings" position={[0, -0.01, -0.12]} material={MAT.body}>
          <boxGeometry args={[1.25, 0.025, 0.28]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh name="engine" position={[s * 0.42, -0.02, -0.2]} rotation={[Math.PI / 2, 0, 0]} material={MAT.body}>
              <cylinderGeometry args={[0.05, 0.06, 0.3, 14]} />
            </mesh>
            <mesh name="wingtip" position={[s * 0.62, 0, -0.12]} material={MAT.glow}>
              <sphereGeometry args={[0.025, 8, 6]} />
            </mesh>
          </group>
        ))}
        <mesh name="emitter" position={[0, -0.12, 0]} material={MAT.glow}>
          <sphereGeometry args={[0.04, 12, 8]} />
        </mesh>
      </group>
      <mesh name="beam" geometry={beamGeo} material={MAT.beam} position={[0, SCREEN_Y + beamH / 2, -0.2]} />
      <group ref={frame} name="holo-frame" position={[0, SCREEN_Y, 0]}>
        {(
          [
            [0, h / 2 + fw, w + 4 * fw, fw * 2],
            [0, -h / 2 - fw, w + 4 * fw, fw * 2],
          ] as const
        ).map(([x, y, sw, sh], i) => (
          <mesh key={i} position={[x, y, 0.002]} material={MAT.glow}>
            <planeGeometry args={[sw, sh]} />
          </mesh>
        ))}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * (w / 2 + fw), 0, 0.002]} material={MAT.glow}>
            <planeGeometry args={[fw * 2, h]} />
          </mesh>
        ))}
      </group>
      <mesh ref={screen} name="hologram" position={[0, SCREEN_Y, 0]} material={mat}>
        <planeGeometry args={[w, h]} />
      </mesh>
    </group>
  );
}
