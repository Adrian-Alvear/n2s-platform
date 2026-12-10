"use client";

import { ContactShadows, RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CLAY, DISPLAY, fitInDisplay, roundedRect } from "./clay";
import type { Media } from "./media";
import { ScreenSurface } from "./screen-surface";
import { type Clock, fitDistance, mix, SCREEN_Y, seg, spring, wobble } from "./timeline";

/**
 * K14 (round 14): a laptop assembles from its parts, then its screen powers
 * on. Named parts (base, keyboard, trackpad, hinge, lid) each arrive on its
 * own axis with a small rotation that straightens as it lands, 100 ms apart,
 * on an underdamped spring; the lid lands closed (a small squash), springs
 * open, and the screen comes on. The camera dollies ~15° across it all and
 * pushes in a little at screen-on. All motion is a pure function of clock.t.
 */
export const LAPTOP_END = 2.85;
const SCREEN_ON = 1.8;

const LW = DISPLAY.w + 0.12;
const LH = DISPLAY.h + 0.15;
const LT = 0.026;
const BW = LW;
const BD = 1.1;
const BT = 0.05;
const TILT = THREE.MathUtils.degToRad(14);
const HY = SCREEN_Y - Math.cos(TILT) * (LH / 2);
const HZ = Math.sin(TILT) * (LH / 2);
const BASE_Y = HY - BT / 2;
const BASE_Z = HZ + BD / 2;
const FLOOR = HY - BT;

const ROWS = 5;
const COLS = 13;
const KD = 0.44;
const KZ = -BD / 2 + 0.1 + KD / 2;
const PITCH_X = (BW - 0.26) / COLS;
const PITCH_Z = KD / ROWS;

/** Each part: start time, offset it flies from, rotation it straightens from. */
type Part = { a: number; from: [number, number, number]; rot: [number, number, number] };
const PARTS: Record<"base" | "keyboard" | "trackpad" | "hinge" | "lid", Part> = {
  base: { a: 0, from: [0, -1.5, 0.4], rot: [0.55, 0, 0.18] },
  keyboard: { a: 0.1, from: [0, 1.4, -0.1], rot: [0, 0, -0.4] },
  trackpad: { a: 0.2, from: [0.2, 0.25, 1.8], rot: [0, 0.9, 0] },
  hinge: { a: 0.3, from: [-2.4, 0.1, 0], rot: [2.6, 0, 0] },
  lid: { a: 0.42, from: [0.1, 1.7, -0.7], rot: [0, 0.45, 0.3] },
};
const LID_OPEN_AT = 1.0;
const CLICK_AT = 0.66;

function place(o: THREE.Object3D | null, home: [number, number, number], part: Part, t: number) {
  if (!o) return;
  const k = spring(t, part.a);
  const r = 1 - k;
  o.visible = t > part.a;
  o.position.set(home[0] + part.from[0] * r, home[1] + part.from[1] * r, home[2] + part.from[2] * r);
  o.rotation.set(part.rot[0] * r, part.rot[1] * r, part.rot[2] * r);
}
function hingeLid(o: THREE.Object3D | null, t: number) {
  if (!o) return;
  const k = spring(t, LID_OPEN_AT, 9, 0.55);
  o.rotation.x = mix(Math.PI / 2, -TILT, k);
}
function squash(o: THREE.Object3D | null, t: number) {
  if (!o) return;
  const s = 0.05 * wobble(t, CLICK_AT, 22, 10);
  o.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
}
const look = new THREE.Vector3();
function dolly(cam: THREE.PerspectiveCamera, aspect: number, t: number) {
  const d = fitDistance(cam.fov, aspect, BW + 0.5, 2.05, 1.08);
  const az = THREE.MathUtils.degToRad(mix(16, 1, seg(t, 0, LAPTOP_END)));
  const el = THREE.MathUtils.degToRad(mix(17, 11, seg(t, 0, LAPTOP_END)));
  const dist = d * mix(1.07, 1, seg(t, SCREEN_ON, LAPTOP_END));
  look.set(0, SCREEN_Y - 0.2, 0.25);
  cam.position.set(
    look.x + dist * Math.sin(az) * Math.cos(el),
    look.y + dist * Math.sin(el),
    look.z + dist * Math.cos(az) * Math.cos(el),
  );
  cam.lookAt(look);
}

function Keys() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new RoundedBoxGeometry(PITCH_X * 0.84, 0.012, PITCH_Z * 0.8, 2, 0.004), []);
  // Rows of 13; the bottom row is 4 keys, a 6-wide space bar, 3 keys.
  const layout = useMemo(() => {
    const out: { x: number; z: number; sx: number }[] = [];
    for (let r = 0; r < ROWS - 1; r++)
      for (let c = 0; c < COLS; c++) out.push({ x: -((COLS - 1) / 2) + c, z: r, sx: 1 });
    [0, 1, 2, 3].forEach((c) => out.push({ x: -6 + c, z: ROWS - 1, sx: 1 }));
    out.push({ x: -6 + 6.5, z: ROWS - 1, sx: 6 + 5 * 0.16 / 0.84 });
    [10, 11, 12].forEach((c) => out.push({ x: -6 + c, z: ROWS - 1, sx: 1 }));
    return out;
  }, []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    layout.forEach((k, i) => {
      o.position.set(k.x * PITCH_X, 0.006, -KD / 2 + (k.z + 0.5) * PITCH_Z);
      o.scale.set(k.sx, 1, 1);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  }, [layout]);
  return <instancedMesh ref={ref} name="keys" args={[geo, CLAY.key, layout.length]} />;
}

export function Laptop({
  media,
  still,
  clock,
}: {
  media: Media;
  still: THREE.Texture | null;
  clock: RefObject<Clock>;
}) {
  const root = useRef<THREE.Group>(null);
  const base = useRef<THREE.Group>(null);
  const keyboard = useRef<THREE.Group>(null);
  const trackpad = useRef<THREE.Group>(null);
  const hinge = useRef<THREE.Group>(null);
  const lid = useRef<THREE.Group>(null);
  const lidHinge = useRef<THREE.Group>(null);
  const pic = fitInDisplay(media.width / media.height);
  const bezel = useMemo(() => roundedRect(LW - 0.014, LH - 0.014, 0.02), []);
  const well = useMemo(() => roundedRect(BW - 0.2, KD + 0.03, 0.02), []);
  const display = useMemo(() => new THREE.PlaneGeometry(DISPLAY.w, DISPLAY.h), []);

  useFrame(({ camera, size }) => {
    const t = clock.current?.t ?? 0;
    place(base.current, [0, BASE_Y, BASE_Z], PARTS.base, t);
    place(keyboard.current, [0, BASE_Y + BT / 2, BASE_Z + KZ], PARTS.keyboard, t);
    place(trackpad.current, [0, BASE_Y + BT / 2, BASE_Z + BD / 2 - 0.22], PARTS.trackpad, t);
    place(hinge.current, [0, HY, HZ], PARTS.hinge, t);
    place(lid.current, [0, HY + 0.013, HZ], PARTS.lid, t);
    hingeLid(lidHinge.current, t);
    squash(root.current, t);
    dolly(camera as THREE.PerspectiveCamera, size.width / Math.max(1, size.height), t);
  });

  return (
    <group>
      <group ref={root} name="laptop" position={[0, FLOOR, 0]}>
        <group position={[0, -FLOOR, 0]}>
          <group ref={base} name="base">
            <RoundedBox args={[BW, BT, BD]} radius={0.018} smoothness={4} material={CLAY.shell} />
            <mesh position={[0, -BT / 2 - 0.001, 0]} rotation={[Math.PI / 2, 0, 0]} material={CLAY.shellDark}>
              <planeGeometry args={[BW - 0.3, BD - 0.3]} />
            </mesh>
          </group>
          <group ref={keyboard} name="keyboard">
            <mesh geometry={well} material={CLAY.well} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0007, 0]} />
            <Keys />
          </group>
          <group ref={trackpad} name="trackpad">
            <RoundedBox args={[0.52, 0.004, 0.31]} radius={0.0019} smoothness={2} material={CLAY.pad} position={[0, 0.001, 0]} />
          </group>
          <group ref={hinge} name="hinge">
            <mesh rotation={[0, 0, Math.PI / 2]} material={CLAY.shellDark}>
              <cylinderGeometry args={[0.024, 0.024, LW * 0.72, 16]} />
            </mesh>
          </group>
          <group ref={lid} name="lid">
            <group ref={lidHinge}>
              <group position={[0, LH / 2 + 0.012, 0]}>
                <RoundedBox args={[LW, LH, LT]} radius={0.012} smoothness={4} material={CLAY.shell} />
                <mesh geometry={bezel} material={CLAY.bezel} position={[0, 0, LT / 2 + 0.0008]} />
                <mesh geometry={display} material={CLAY.well} position={[0, 0.012, LT / 2 + 0.0014]} />
                <mesh material={CLAY.shellDark} position={[0, LH / 2 - 0.032, LT / 2 + 0.0014]}>
                  <circleGeometry args={[0.007, 12]} />
                </mesh>
                <group position={[0, 0.012, LT / 2 + 0.002]}>
                  <ScreenSurface media={media} still={still} w={pic.w} h={pic.h} clock={clock} on={SCREEN_ON} glow={0.55} />
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
      <ContactShadows position={[0, FLOOR - 0.001, BASE_Z]} scale={[3.4, 2.6]} far={0.9} blur={2.4} opacity={0.65} resolution={256} color="#000" />
    </group>
  );
}
