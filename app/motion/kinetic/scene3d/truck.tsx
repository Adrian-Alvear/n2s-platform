"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { type RefObject, useMemo, useRef } from "react";
import * as THREE from "three";
import { blobTexture, CLAY, DISPLAY, fadeTexture, fitInDisplay, roundedRect } from "./clay";
import type { Media } from "./media";
import { ScreenSurface } from "./screen-surface";
import { type Clock, fitDistance, mix, SCREEN_Y, seg, wobble } from "./timeline";

/**
 * K12 (round 14): a small flatbed truck carries the project's screen on a
 * stand. It drives in from the distance along an eased curve (wheels spin by
 * distance travelled, the body rolls into the bend), brakes with a
 * suspension nod and a few dust puffs, and parks facing the viewer; the
 * camera follows with a lag and eases to a hero angle; the screen powers on.
 * Pure function of clock.t; named parts for a later GLB.
 */
export const TRUCK_END = 3.4;
const DRIVE = 2.3;
const SCREEN_ON = 2.4;

const R = 0.19;
const CH = R + 0.13; // chassis top
const BL = DISPLAY.w + 0.34; // bed length
const BED_TOP = CH + 0.06;
const STAND = 0.16;
const FW = DISPLAY.w + 0.1;
const FH = DISPLAY.h + 0.1;
const SCREEN_LOCAL = BED_TOP + STAND + FH / 2;
const GROUND = SCREEN_Y - SCREEN_LOCAL;
const CAB_X = BL / 2 + 0.4;
const AXLES = [-BL / 2 + 0.42, CAB_X + 0.06];
const TRACK = 0.4;

const path = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(-12, 0, -8),
    new THREE.Vector3(-7, 0, -4.6),
    new THREE.Vector3(-3.6, 0, -1.3),
    new THREE.Vector3(-1.4, 0, -0.12),
    new THREE.Vector3(0, 0, 0),
  ],
  false,
  "centripetal",
);
const LENGTH = path.getLength();
const progress = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t / DRIVE))) ** 2.4;
const P = new THREE.Vector3();
const T = new THREE.Vector3();
function at(t: number) {
  const u = progress(t);
  path.getPointAt(u, P);
  path.getTangentAt(u, T);
  return { x: P.x, z: P.z, yaw: Math.atan2(-T.z, T.x), dist: u * LENGTH };
}

/** Dust: spawn time and which wheel (rear/front, near/far side). */
const PUFFS: { s: number; ax: number; side: number }[] = [
  ...[0.3, 0.52, 0.74, 0.96, 1.18, 1.4].map((s, i) => ({ s, ax: 0, side: i % 2 ? 1 : -1 })),
  { s: 2.02, ax: 1, side: 1 },
  { s: 2.12, ax: 0, side: 1 },
  { s: 2.22, ax: 1, side: -1 },
  { s: 2.28, ax: 0, side: 1 },
];

const look = new THREE.Vector3();
const hero = new THREE.Vector3();
function drive(
  t: number,
  rig: THREE.Object3D | null,
  body: THREE.Object3D | null,
  shadow: THREE.Object3D | null,
  wheels: THREE.Object3D | null,
) {
  const a = at(t);
  const b = at(t - 0.03);
  rig?.position.set(a.x, GROUND, a.z);
  rig?.rotation.set(0, a.yaw, 0);
  shadow?.position.set(a.x + Math.cos(a.yaw) * 0.25, GROUND + 0.004, a.z - Math.sin(a.yaw) * 0.25);
  shadow?.rotation.set(-Math.PI / 2, 0, a.yaw);
  const speed = (a.dist - b.dist) / 0.03;
  const yawRate = (a.yaw - b.yaw) / 0.03;
  const roll = Math.max(-0.07, Math.min(0.07, yawRate * speed * 0.012));
  const pitch = -0.03 * seg(t, 1.35, 2.15) * (1 - seg(t, DRIVE, 2.55)) + 0.035 * wobble(t, DRIVE, 13, 5.5);
  body?.rotation.set(roll, 0, pitch);
  wheels?.traverse((o) => {
    if (o.name === "wheel") o.rotation.z = -a.dist / R;
  });
}
function puffs(t: number, group: THREE.Object3D | null, cam: THREE.Camera) {
  group?.children.forEach((m, i) => {
    const p = PUFFS[i]!;
    const age = t - p.s;
    const mesh = m as THREE.Mesh;
    mesh.visible = age > 0 && age < 1;
    if (!mesh.visible) return;
    const w = at(p.s);
    const lx = AXLES[p.ax]! - 0.1;
    const lz = p.side * (TRACK + 0.05);
    const c = Math.cos(w.yaw);
    const s = Math.sin(w.yaw);
    mesh.position.set(w.x + lx * c + lz * s, GROUND + 0.08 + age * 0.22, w.z - lx * s + lz * c);
    mesh.quaternion.copy(cam.quaternion);
    const k = 1 - (1 - age) ** 3;
    mesh.scale.setScalar(0.12 + 0.5 * k);
    (mesh.material as THREE.MeshBasicMaterial).opacity = 0.3 * (1 - age) ** 1.6;
  });
}
function camera(cam: THREE.PerspectiveCamera, aspect: number, t: number) {
  const d = fitDistance(cam.fov, aspect, BL + 1.2, SCREEN_LOCAL + FH / 2 + 0.25, 1.06);
  hero.set(0.32, SCREEN_Y - 0.32, 0);
  const az = THREE.MathUtils.degToRad(mix(4, 20, seg(t, 0.4, TRUCK_END)));
  const el = THREE.MathUtils.degToRad(mix(13, 8, seg(t, 0.4, TRUCK_END)));
  const dist = d * mix(1.35, 1, seg(t, 0.2, TRUCK_END));
  // Look at the truck (lagging it), easing to the hero target.
  const lag = at(t - 0.22);
  const k = seg(t, 0.7, 2.9);
  look.set(mix(lag.x, hero.x, k), mix(GROUND + 0.8, hero.y, k), mix(lag.z, hero.z, k));
  cam.position.set(
    hero.x + dist * Math.sin(az) * Math.cos(el),
    hero.y + dist * Math.sin(el),
    hero.z + dist * Math.cos(az) * Math.cos(el),
  );
  cam.lookAt(look);
}

function Wheel({ x, z }: { x: number; z: number }) {
  const out = z > 0 ? 1 : -1;
  return (
    <group position={[x, R, z]}>
      <group name="wheel">
        <mesh material={CLAY.tyre}>
          <torusGeometry args={[R * 0.7, R * 0.3, 12, 32]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} material={CLAY.rim}>
          <cylinderGeometry args={[R * 0.5, R * 0.5, 0.15, 24]} />
        </mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, out * 0.078]} material={CLAY.chassis}>
          <cylinderGeometry args={[R * 0.16, R * 0.16, 0.012, 16]} />
        </mesh>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh
            key={i}
            rotation={[0, 0, (i * 2 * Math.PI) / 5]}
            position={[0, 0, out * 0.077]}
            material={CLAY.chassis}
          >
            <boxGeometry args={[0.022, R * 0.84, 0.008]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** Ground: faint tiles with grain, fading into the page at its edges. */
function groundMaterial() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#1f1d1c";
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 900; i++) {
    const v = 27 + ((i * 7919) % 11);
    g.fillStyle = `rgb(${v},${v - 2},${v - 4})`;
    g.fillRect((i * 37) % 128, (i * 61) % 128, 1, 1);
  }
  g.fillStyle = "#2b2927";
  g.fillRect(0, 0, 128, 2);
  g.fillRect(0, 0, 2, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(16, 16);
  map.anisotropy = 4;
  return new THREE.MeshStandardMaterial({
    map,
    alphaMap: fadeTexture(),
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
  });
}
const shadowMat = () =>
  new THREE.MeshBasicMaterial({ color: "#000", map: blobTexture(), transparent: true, opacity: 0.6, depthWrite: false });
const dustMat = () =>
  new THREE.MeshBasicMaterial({ color: "#a59b90", map: blobTexture(), transparent: true, opacity: 0, depthWrite: false });

export function Truck({
  media,
  still,
  clock,
}: {
  media: Media;
  still: THREE.Texture | null;
  clock: RefObject<Clock>;
}) {
  const rig = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const shadow = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Group>(null);
  const ground = useMemo(() => groundMaterial(), []);
  const shade = useMemo(() => shadowMat(), []);
  const dusts = useMemo(() => PUFFS.map(() => dustMat()), []);
  const bezel = useMemo(() => roundedRect(FW - 0.02, FH - 0.02, 0.02), []);
  const pic = fitInDisplay(media.width / media.height);

  useFrame(({ camera: cam, size }) => {
    const t = clock.current?.t ?? 0;
    drive(t, rig.current, body.current, shadow.current, rig.current);
    puffs(t, dust.current, cam);
    camera(cam as THREE.PerspectiveCamera, size.width / Math.max(1, size.height), t);
  });

  return (
    <group name="truck-scene">
      <mesh name="ground" material={ground} rotation={[-Math.PI / 2, 0, 0]} position={[0, GROUND, 0]} renderOrder={-1}>
        <planeGeometry args={[16, 16]} />
      </mesh>
      <mesh ref={shadow} name="blob-shadow" material={shade} scale={[BL + 1.5, 1.35, 1]} renderOrder={1}>
        <planeGeometry args={[1, 1]} />
      </mesh>
      <group ref={dust} name="dust">
        {dusts.map((m, i) => (
          <mesh key={i} material={m} visible={false} renderOrder={3}>
            <planeGeometry args={[1, 1]} />
          </mesh>
        ))}
      </group>
      <group ref={rig} name="truck">
        <group name="axles">
          {AXLES.flatMap((x) => [<Wheel key={`${x}a`} x={x} z={TRACK} />, <Wheel key={`${x}b`} x={x} z={-TRACK} />])}
        </group>
        <group position={[0, R, 0]}>
          <group ref={body} name="body">
            <group position={[0, -R, 0]}>
              <RoundedBox name="chassis" args={[BL + 0.95, 0.1, 0.62]} radius={0.03} position={[0.3, CH - 0.05, 0]} material={CLAY.chassis} />
              <RoundedBox name="bed" args={[BL, 0.06, 0.9]} radius={0.02} position={[0, CH + 0.03, 0]} material={CLAY.bed} />
              {[-1, 1].map((s) => (
                <RoundedBox key={s} name="bed-rail" args={[BL, 0.07, 0.04]} radius={0.015} position={[0, BED_TOP + 0.03, s * 0.43]} material={CLAY.chassis} />
              ))}
              <group name="cab" position={[CAB_X, 0, 0]}>
                <RoundedBox args={[0.86, 0.36, 0.88]} radius={0.1} smoothness={4} position={[0.02, CH + 0.16, 0]} material={CLAY.paint} />
                <RoundedBox args={[0.56, 0.4, 0.82]} radius={0.12} smoothness={4} position={[-0.1, CH + 0.5, 0]} material={CLAY.paint} />
                <RoundedBox args={[0.03, 0.26, 0.68]} radius={0.012} position={[0.175, CH + 0.52, 0]} material={CLAY.glass} />
                {[-1, 1].map((s) => (
                  <RoundedBox key={s} args={[0.34, 0.22, 0.02]} radius={0.008} position={[-0.1, CH + 0.53, s * 0.411]} material={CLAY.glass} />
                ))}
                <RoundedBox args={[0.03, 0.12, 0.5]} radius={0.01} position={[0.45, CH + 0.12, 0]} material={CLAY.chassis} />
                {[-1, 1].map((s) => (
                  <mesh key={s} position={[0.452, CH + 0.2, s * 0.32]} rotation={[0, Math.PI / 2, 0]} material={CLAY.lamp}>
                    <circleGeometry args={[0.045, 16]} />
                  </mesh>
                ))}
                {[-1, 1].map((s) => (
                  <RoundedBox key={s} name="fender" args={[0.5, 0.06, 0.16]} radius={0.025} position={[0.06, R * 2 + 0.03, s * 0.42]} material={CLAY.paintDark} />
                ))}
              </group>
              {[-1, 1].map((s) => (
                <mesh key={s} position={[-BL / 2 - 0.001, CH, s * 0.34]} rotation={[0, -Math.PI / 2, 0]} material={CLAY.tail}>
                  <planeGeometry args={[0.03, 0.08]} />
                </mesh>
              ))}
              <group name="stand">
                <RoundedBox args={[0.9, 0.035, 0.36]} radius={0.012} position={[0, BED_TOP + 0.018, -0.05]} material={CLAY.chassis} />
                {[-0.5, 0.5].map((x) => (
                  <RoundedBox key={x} args={[0.05, STAND + 0.1, 0.05]} radius={0.012} position={[x, BED_TOP + STAND / 2 + 0.03, -0.06]} material={CLAY.chassis} />
                ))}
                <group position={[0, SCREEN_LOCAL, 0]}>
                  <RoundedBox name="frame" args={[FW, FH, 0.06]} radius={0.02} smoothness={4} position={[0, 0, -0.03]} material={CLAY.shellDark} />
                  <mesh geometry={bezel} material={CLAY.bezel} position={[0, 0, 0.0008]} />
                  <mesh material={CLAY.well} position={[0, 0, 0.0014]}>
                    <planeGeometry args={[DISPLAY.w, DISPLAY.h]} />
                  </mesh>
                  <group position={[0, 0, 0.002]}>
                    <ScreenSurface media={media} still={still} w={pic.w} h={pic.h} clock={clock} on={SCREEN_ON} glow={0.5} />
                  </group>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
