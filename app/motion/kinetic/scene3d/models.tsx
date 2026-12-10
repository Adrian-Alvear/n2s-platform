"use client";

import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { MAT, screenMaterial } from "./materials";
import { type Clock, easeOut, easeOutBack, END3D, mix, powerOn, SCREEN_Y, seg } from "./timeline";

/**
 * The four procedural models for K11–K14 (round 13). Each is built around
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

// ---- K12 car + trailer ---------------------------------------------------------
const WHEEL_R = 0.17;
function Wheel({ x, y, z }: { x: number; y: number; z: number }) {
  return (
    <group position={[x, y, z]} name="wheel">
      <mesh rotation={[Math.PI / 2, 0, 0]} material={MAT.tyre}>
        <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.12, 18]} />
      </mesh>
      <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, z > 0 ? 0.062 : -0.062]} material={MAT.accent}>
        <cylinderGeometry args={[WHEEL_R * 0.45, WHEEL_R * 0.45, 0.01, 12]} />
      </mesh>
    </group>
  );
}
function spinWheels(root: THREE.Object3D | null, angle: number) {
  root?.traverse((o) => {
    if (o.name === "wheel") o.rotation.set(0, 0, angle);
  });
}
export function Car({ info, clock }: ModelProps) {
  const { w, h } = info;
  const rig = useRef<THREE.Group>(null);
  const screen = useRef<THREE.Mesh>(null);
  const mat = useScreenMat(info.tex);
  const bezel = useMemo(() => new RoundedBoxGeometry(w + 0.1, h + 0.1, 0.05, 2, 0.02), [w, h]);
  const bedTop = SCREEN_Y - h / 2 - 0.05 - 0.14;
  const wheelY = bedTop - 0.1 - 0.06;
  const roadY = wheelY - WHEEL_R;
  const tractorX = w / 2 + 0.2 + 0.62;
  const end = END3D.car;
  useFrame(() => {
    const k = t(clock);
    const x = mix(-7.5, 0, easeOut(k, 0, 2.1));
    setXYZ(rig.current, x, 0, 0);
    // A small nod as it brakes, settling to level by the end.
    const nod = 0.025 * Math.sin((k - 1.9) * 9) * (1 - seg(k, 1.9, end)) * (k > 1.9 ? 1 : 0);
    setRot(rig.current, 0, 0, nod);
    spinWheels(rig.current, -x / WHEEL_R);
    setGlow(mat, 1);
  });
  return (
    <group name="car-scene">
      <mesh name="road" rotation={[-Math.PI / 2, 0, 0]} position={[0, roadY, 0]} material={MAT.road}>
        <planeGeometry args={[30, 8]} />
      </mesh>
      {[-4, -2, 0, 2, 4].map((dx) => (
        <mesh key={dx} name="road-dash" rotation={[-Math.PI / 2, 0, 0]} position={[dx, roadY + 0.002, 0.9]} material={MAT.line}>
          <planeGeometry args={[0.8, 0.04]} />
        </mesh>
      ))}
      <group ref={rig} name="rig">
        <group name="trailer">
          <mesh name="trailer-bed" position={[0, bedTop - 0.05, 0]} material={MAT.bodyLight}>
            <boxGeometry args={[w + 0.4, 0.1, 0.8]} />
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} name="panel-post" position={[s * (w / 2 - 0.1), bedTop + 0.07, -0.05]} material={MAT.body}>
              <boxGeometry args={[0.05, 0.14, 0.05]} />
            </mesh>
          ))}
          <mesh name="panel-frame" geometry={bezel} material={MAT.body} position={[0, SCREEN_Y, -0.03]} />
          <Screen info={info} mat={mat} screenRef={screen} />
          <Wheel x={-w / 2 + 0.05} y={wheelY} z={0.36} />
          <Wheel x={-w / 2 + 0.05} y={wheelY} z={-0.36} />
          <Wheel x={w / 2 - 0.25} y={wheelY} z={0.36} />
          <Wheel x={w / 2 - 0.25} y={wheelY} z={-0.36} />
        </group>
        <mesh name="hitch" position={[w / 2 + 0.25, bedTop - 0.08, 0]} material={MAT.body}>
          <boxGeometry args={[0.2, 0.05, 0.08]} />
        </mesh>
        <group name="tractor" position={[tractorX, 0, 0]}>
          <mesh name="tractor-body" position={[0, bedTop - 0.02, 0]} material={MAT.paint}>
            <boxGeometry args={[0.95, 0.3, 0.7]} />
          </mesh>
          <mesh name="tractor-cabin" position={[-0.12, bedTop + 0.28, 0]} material={MAT.paint}>
            <boxGeometry args={[0.5, 0.32, 0.64]} />
          </mesh>
          <mesh name="windshield" position={[0.135, bedTop + 0.3, 0]} material={MAT.glass}>
            <boxGeometry args={[0.02, 0.2, 0.54]} />
          </mesh>
          <mesh name="headlight" position={[0.48, bedTop - 0.02, 0.24]} material={MAT.glow}>
            <boxGeometry args={[0.02, 0.06, 0.1]} />
          </mesh>
          <Wheel x={-0.28} y={wheelY} z={0.36} />
          <Wheel x={-0.28} y={wheelY} z={-0.36} />
          <Wheel x={0.3} y={wheelY} z={0.36} />
          <Wheel x={0.3} y={wheelY} z={-0.36} />
        </group>
      </group>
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

// ---- K14 assemble a laptop -----------------------------------------------------
const ROWS = 4;
const COLS = 11;
const KEYS = ROWS * COLS;
/** Deterministic scatter (no Math.random in render). */
const scatter = (i: number) => {
  const a = Math.sin(i * 12.9898) * 43758.5453;
  const b = Math.sin(i * 78.233) * 12345.678;
  return [((a - Math.floor(a)) - 0.5) * 5, 1 + (b - Math.floor(b)) * 2.5, ((a * 0.7 - Math.floor(a * 0.7)) - 0.2) * 3];
};
const dummy = new THREE.Object3D();
function placeKeys(m: THREE.InstancedMesh | null, home: [number, number, number][], k: number) {
  if (!m) return;
  home.forEach(([x, y, z], i) => {
    const p = easeOutBack(k, 0.55 + i * 0.012, 1.15 + i * 0.012);
    const [sx, sy, sz] = scatter(i);
    dummy.position.set(x + sx * (1 - p), y + sy * (1 - p), z + sz * (1 - p));
    dummy.rotation.set((1 - p) * 2.4, (1 - p) * 1.7, 0);
    dummy.updateMatrix();
    m.setMatrixAt(i, dummy.matrix);
  });
  m.instanceMatrix.needsUpdate = true;
}
function flyIn(o: THREE.Object3D | null, home: [number, number, number], from: [number, number, number], rot: [number, number, number], p: number) {
  setXYZ(o, home[0] + from[0] * (1 - p), home[1] + from[1] * (1 - p), home[2] + from[2] * (1 - p));
  setRot(o, rot[0] * (1 - p), rot[1] * (1 - p), rot[2] * (1 - p));
}
export function Assemble({ info, clock }: ModelProps) {
  const { w, h } = info;
  const lid = useRef<THREE.Group>(null);
  const base = useRef<THREE.Mesh>(null);
  const hinge = useRef<THREE.Group>(null);
  const pad = useRef<THREE.Mesh>(null);
  const keys = useRef<THREE.InstancedMesh>(null);
  const screen = useRef<THREE.Mesh>(null);
  const mat = useScreenMat(info.tex);
  const bezel = useMemo(() => new RoundedBoxGeometry(w + 0.1, h + 0.1, 0.04, 2, 0.02), [w, h]);
  const bw = w + 0.2;
  const baseGeo = useMemo(() => new RoundedBoxGeometry(bw, 0.05, 1.0, 2, 0.02), [bw]);
  const hingeY = SCREEN_Y - h / 2 - 0.05;
  const keyGeo = useMemo(() => new THREE.BoxGeometry(((bw - 0.3) / COLS) * 0.78, 0.018, 0.07), [bw]);
  const home = useMemo(() => {
    const out: [number, number, number][] = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        out.push([-((bw - 0.3) / 2) + ((c + 0.5) * (bw - 0.3)) / COLS, hingeY - 0.005 + 0.012, 0.16 + r * 0.095]);
    return out;
  }, [bw, hingeY]);
  useFrame(() => {
    const k = t(clock);
    flyIn(base.current, [0, hingeY - 0.03, 0.5], [0, -2.6, 0.4], [0.9, 0, 0], easeOutBack(k, 0, 0.8));
    flyIn(hinge.current, [0, hingeY, 0], [-3.2, 0.4, 0], [0, 0, 2], easeOutBack(k, 0.2, 0.85));
    flyIn(lid.current, [0, 0, 0], [0, 2.8, -1.6], [-1.3, 0, 0], easeOutBack(k, 0.35, 1.25));
    flyIn(pad.current, [0, hingeY - 0.003, 0.82], [2.6, 0.8, 1.2], [0, 1.5, 0], easeOutBack(k, 0.8, 1.35));
    placeKeys(keys.current, home, k);
    const p = powerOn(k, 1.9);
    setScale(screen.current, p.sx, p.sy);
    setGlow(mat, p.glow);
  });
  return (
    <group name="laptop">
      <mesh ref={base} name="base" geometry={baseGeo} material={MAT.bodyLight} />
      <group ref={hinge} name="hinge">
        <mesh rotation={[0, 0, Math.PI / 2]} material={MAT.body}>
          <cylinderGeometry args={[0.03, 0.03, w * 0.6, 12]} />
        </mesh>
      </group>
      <mesh ref={pad} name="trackpad" material={MAT.body}>
        <boxGeometry args={[0.42, 0.006, 0.24]} />
      </mesh>
      <instancedMesh ref={keys} name="keys" args={[keyGeo, MAT.body, KEYS]} />
      <group ref={lid} name="lid">
        <mesh name="lid-bezel" geometry={bezel} material={MAT.body} position={[0, SCREEN_Y, -0.025]} />
        <Screen info={info} mat={mat} screenRef={screen} />
      </group>
    </group>
  );
}
