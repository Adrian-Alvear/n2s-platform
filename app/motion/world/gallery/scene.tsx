"use client";

import { Environment, useProgress } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ACCENT, CameraRail, doorwayTexture, Dust, FOG, Floor, IntroClock, Mist, Pool, Post, Screen, Shaft, Ticker, Warmup, Wireframe, boxGeo, useConcrete } from "../premium/kit";
import { Overlay } from "../premium/overlay";
import { detectTier, TIERS } from "../premium/quality";
import { R, resetRail, restingAt } from "../premium/rail";
import { makeReveal, withReveal, type RevealUniforms } from "../premium/reveal";
import type { SceneProps } from "../premium/shell";
import "../premium/premium.css";
import { HALL, SCREEN_W, SCREEN_Y, SLAB, galleryPlan, type GalleryPlan } from "./plan";

/**
 * Dark Gallery (/motion/world/gallery). A brutalist concrete hall, wet
 * floor, skylight slits, dust; the camera runs an authored rail past one lit
 * slab per project. Intro: a wireframe wave runs down the hall, the light
 * sweep follows it and leaves the textured room behind.
 */
export default function GalleryScene({ stops, projects, email, start, onExit }: SceneProps) {
  const [tier] = useState(() => TIERS[detectTier()]);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const plan = useMemo(() => galleryPlan(stops), [stops]);
  const reveal = useMemo(() => makeReveal(plan.origin, ACCENT), [plan]);
  const [ready, setReady] = useState(false);
  const [intro, setIntro] = useState(!reduced);
  const progress = useProgress((s) => s.progress);

  // Reset before the first frame; with reduced motion there is no intro.
  useState(() => resetRail(stops.length, start, reduced));

  const onReady = useCallback(() => setReady(true), []);
  const onIntroDone = useCallback(() => setIntro(false), []);
  const byslug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects]);

  return (
    <div className="pm-root" role="dialog" aria-label="Dark Gallery">
      <Canvas
        frameloop="demand"
        dpr={tier.dpr}
        gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
        camera={{ fov: 42, position: plan.from.pos.toArray() }}
      >
        <color attach="background" args={[FOG]} />
        <fogExp2 attach="fog" args={[FOG, 0.055]} />
        <Suspense fallback={null}>
          <Environment files="/models/guide/gallery/env.hdr" environmentIntensity={0.32} />
          <Hall plan={plan} reveal={reveal} tier={tier} reduced={reduced} stops={stops} byslug={byslug} />
          <Warmup onReady={onReady} />
        </Suspense>
        <IntroClock reveal={reveal} onDone={onIntroDone} />
        <CameraRail poses={plan.poses} from={plan.from} maxSpeed={1.15} />
        <Ticker />
        <Post tier={tier} />
      </Canvas>
      <div className="pm-veil" data-gone={ready ? "" : undefined} style={{ "--pm-load": progress / 100 } as CSSProperties}>
        <i />
      </div>
      <Overlay stops={stops} email={email} ready={ready} intro={intro} onExit={onExit} kind="Gallery" />
    </div>
  );
}

function Hall({ plan, reveal, tier, reduced, stops, byslug }: { plan: GalleryPlan; reveal: RevealUniforms; tier: (typeof TIERS)["high"]; reduced: boolean; stops: SceneProps["stops"]; byslug: Map<string, SceneProps["projects"][number]> }) {
  const mats = useConcrete(reveal);
  const { half, height, bays, columns, aboutZ, endZ } = plan;
  const len = HALL.back - endZ;
  const midZ = (HALL.back + endZ) / 2;

  const geos = useMemo(
    () => ({
      wall: boxGeo(0.5, height, len, 3.2),
      ceil: boxGeo(half * 2 + 1, 0.5, len, 3.2),
      col: boxGeo(0.82, height, 0.82, 2.4),
      beam: boxGeo(half * 2, 0.7, 0.82, 2.4),
      slab: boxGeo(SLAB.w, SLAB.h, SLAB.d, 1.6),
      endSide: boxGeo(half - 0.95, height, 0.6, 3.2),
      endTop: boxGeo(1.9, height - 3.3, 0.6, 3.2),
    }),
    [half, height, len],
  );

  // Instance transforms for columns (two per row) and beams.
  const colMats = useMemo(() => columns.flatMap((z) => [-1, 1].map((s) => new THREE.Matrix4().makeTranslation(s * (half - 0.95), height / 2, z))), [columns, half, height]);
  const beamMats = useMemo(() => columns.map((z) => new THREE.Matrix4().makeTranslation(0, height - 0.35, z)), [columns, height]);
  const cols = useRef<THREE.InstancedMesh>(null);
  const beams = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    colMats.forEach((m, i) => cols.current?.setMatrixAt(i, m));
    beamMats.forEach((m, i) => beams.current?.setMatrixAt(i, m));
    if (cols.current) cols.current.instanceMatrix.needsUpdate = true;
    if (beams.current) beams.current.instanceMatrix.needsUpdate = true;
  }, [colMats, beamMats]);

  // Wireframe: the same boxes in world space, plus a floor grid.
  const wire = useMemo(() => {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(w, h, d));
    const set: THREE.Matrix4[] = [
      ...columns.flatMap((z) => [-1, 1].map((s) => box(0.82, height, 0.82, s * (half - 0.95), height / 2, z))),
      ...columns.map((z) => box(half * 2, 0.7, 0.82, 0, height - 0.35, z)),
      ...bays.flatMap((b) => [box(SLAB.w, SLAB.h, SLAB.d, b.x, SLAB.h / 2, b.z, b.rot), box(SCREEN_W, SCREEN_W * 0.75, 0.05, b.x, SCREEN_Y, b.z, b.rot)]),
      box(0.5, height, len, -half - 0.25, height / 2, midZ),
      box(0.5, height, len, half + 0.25, height / 2, midZ),
    ];
    return { boxes: [set], grid: { x: [-half, half] as [number, number], z: [endZ, HALL.back] as [number, number], step: 1.6 } };
  }, [columns, bays, half, height, len, midZ, endZ]);

  // The screens light the room: one warm-white point light rides to the screen you are at.
  const screenLight = useRef<THREE.PointLight>(null);
  const keyLight = useRef<THREE.SpotLight>(null);
  const lightTarget = useMemo(() => new THREE.Object3D(), []);
  const glow = useRef(0);
  const [here, setHere] = useState(-1);
  const projectIndex = useMemo(() => stops.map((s) => (s.place === "project" ? stops.slice(0, stops.indexOf(s)).filter((x) => x.place === "project").length : -1)), [stops]);
  useFrame((_, dt) => {
    const at = restingAt();
    const pi = at >= 0 ? projectIndex[at] : -1;
    if (pi !== here) setHere(pi);
    // Overhead key light glides to the nearest bay.
    const near = Math.max(0, Math.min(bays.length - 1, Math.round(R.p) - 2));
    const b = bays[near];
    const k = 1 - Math.exp(-dt * (R.reduced ? 60 : 2.5));
    if (keyLight.current) {
      keyLight.current.position.lerp(new THREE.Vector3(b.x * 0.4, height - 0.6, b.z + 2.2), k);
      lightTarget.position.lerp(new THREE.Vector3(b.x, SLAB.h, b.z), k);
      lightTarget.updateMatrixWorld();
    }
    if (screenLight.current) {
      const s = bays[Math.max(0, pi)];
      screenLight.current.position.copy(s.screen).addScaledVector(s.normal, 0.7);
      glow.current += ((pi >= 0 ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * (pi >= 0 ? 1.5 : 5)));
      screenLight.current.intensity = glow.current * 5;
    }
  });

  const slits = useMemo(() => withReveal(new THREE.MeshBasicMaterial({ color: new THREE.Color("#fff3dc").multiplyScalar(0.92), toneMapped: false, fog: false }), reveal), [reveal]);
  const door = useMemo(() => withReveal(new THREE.MeshBasicMaterial({ map: doorwayTexture(), color: new THREE.Color(ACCENT), toneMapped: false }), reveal), [reveal]);

  return (
    <group>
      <Floor w={half * 2 + 1} d={len + 4} center={[0, 0, midZ]} tier={tier} reveal={reveal} />
      <mesh geometry={geos.wall} material={mats.wall} position={[-half - 0.25, height / 2, midZ]} />
      <mesh geometry={geos.wall} material={mats.wall} position={[half + 0.25, height / 2, midZ]} />
      <mesh geometry={geos.ceil} material={mats.dark} position={[0, height + 0.25, midZ]} />
      <instancedMesh ref={cols} args={[geos.col, mats.wall, colMats.length]} frustumCulled={false} />
      <instancedMesh ref={beams} args={[geos.beam, mats.dark, beamMats.length]} frustumCulled={false} />

      {/* End wall with the lit doorway (Contact). */}
      <mesh geometry={geos.endSide} material={mats.wall} position={[-(half + 0.95) / 2, height / 2, endZ]} />
      <mesh geometry={geos.endSide} material={mats.wall} position={[(half + 0.95) / 2, height / 2, endZ]} />
      <mesh geometry={geos.endTop} material={mats.wall} position={[0, 3.3 + (height - 3.3) / 2, endZ]} />
      <mesh material={door} position={[0, 1.65, endZ - 0.32]}>
        <planeGeometry args={[1.9, 3.3]} />
      </mesh>
      <Pool at={new THREE.Vector3(0, 0, endZ + 2)} radius={2.6} strength={0.22} color={ACCENT} reveal={reveal} />

      {/* Bays: slab, screen, a slit of skylight, its shaft and pool. */}
      {bays.map((b, i) => {
        const p = byslug.get(stops.filter((s) => s.place === "project")[i].slug!)!;
        const top = new THREE.Vector3(b.x * 0.45, height, b.z + 1.9);
        return (
          <group key={p.slug}>
            <group position={[b.x, 0, b.z]} rotation-y={b.rot}>
              <mesh geometry={geos.slab} material={mats.slab} position={[0, SLAB.h / 2, 0]} />
              <group position={[0, SCREEN_Y, 0.08]}>
                <Screen project={p} width={SCREEN_W} active={here === i} live={tier.liveMini && here === i} reveal={reveal} glow={() => undefined} />
              </group>
            </group>
            <mesh material={slits} position={[top.x, height - 0.01, top.z]} rotation-x={Math.PI / 2}>
              <planeGeometry args={[1.5, 0.16]} />
            </mesh>
            <Shaft top={top} bottom={new THREE.Vector3(b.x, 0, b.z + 0.4)} r0={0.12} r1={1.05} strength={0.075} reveal={reveal} reduced={reduced} />
            <Pool at={new THREE.Vector3(b.x, 0, b.z + 0.7)} radius={1.6} strength={0.16} reveal={reveal} />
          </group>
        );
      })}

      {/* About: an empty bay, one shaft of light. */}
      <mesh material={slits} position={[0, height - 0.01, aboutZ]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[2.2, 0.22]} />
      </mesh>
      <Shaft top={new THREE.Vector3(0, height, aboutZ)} bottom={new THREE.Vector3(-0.6, 0, aboutZ - 0.5)} r0={0.18} r1={1.5} strength={0.1} reveal={reveal} reduced={reduced} />
      <Pool at={new THREE.Vector3(-0.6, 0, aboutZ - 0.5)} radius={2.1} strength={0.26} reveal={reveal} />

      <primitive object={lightTarget} />
      <spotLight ref={keyLight} target={lightTarget} color="#ffe9c9" intensity={38} angle={0.5} penumbra={0.9} distance={14} decay={1.6} position={[0, height - 0.6, 0]} />
      <pointLight ref={screenLight} color="#e8ecff" intensity={0} distance={6} decay={1.8} />
      <directionalLight color="#bcc6d8" intensity={0.25} position={[2, 8, -30]} />

      <Wireframe boxes={wire.boxes} grid={wire.grid} reveal={reveal} />
      <Dust count={tier.dust} box={[half * 2, height, 22]} reduced={reduced} />
      <Mist center={[0, 0, midZ]} size={[half * 2, len]} reduced={reduced} reveal={reveal} />
    </group>
  );
}

