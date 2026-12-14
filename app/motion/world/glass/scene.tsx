"use client";

import { Environment, useProgress } from "@react-three/drei";
import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, type CSSProperties, useCallback, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ACCENT, CameraRail, doorwayTexture, Dust, FOG, Floor, INTRO, IntroClock, Mist, Pool, Post, Screen, Shaft, Ticker, Warmup, Wireframe, boxGeo, useConcrete } from "../premium/kit";
import { Overlay } from "../premium/overlay";
import { detectTier, TIERS, type TierSettings } from "../premium/quality";
import { R, easeInOut, resetRail, restingAt, seg } from "../premium/rail";
import { DONE, makeReveal, withReveal, type RevealUniforms } from "../premium/reveal";
import type { SceneProps } from "../premium/shell";
import "../premium/premium.css";
import { Figure } from "./figure";
import { SCREEN_W, glassPlan, type GlassPlan } from "./plan";

/**
 * Glass Figure Guide (/motion/world/glass). A dark, foggy, open floor; a
 * faceless mirror figure walks you from stop to stop and turns, slowly, to
 * each project's screen, which floats beside it and slides across its
 * surface. Same rail, intro, post and tiers as the gallery.
 */
export default function GlassScene({ stops, projects, email, start, onExit }: SceneProps) {
  const [tier] = useState(() => TIERS[detectTier()]);
  const [reduced] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const plan = useMemo(() => glassPlan(stops), [stops]);
  const reveal = useMemo(() => makeReveal(plan.origin, ACCENT), [plan]);
  const rise = useMemo(() => makeReveal(plan.origin, ACCENT), [plan]);
  const [ready, setReady] = useState(false);
  const [intro, setIntro] = useState(!reduced);
  const progress = useProgress((s) => s.progress);

  useState(() => resetRail(stops.length, start, reduced));

  const onReady = useCallback(() => setReady(true), []);
  const onIntroDone = useCallback(() => setIntro(false), []);
  const byslug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects]);

  return (
    <div className="pm-root" role="dialog" aria-label="Glass Figure">
      <Canvas frameloop="demand" dpr={tier.dpr} gl={{ antialias: false, powerPreference: "high-performance", stencil: false }} camera={{ fov: 40, position: plan.from.pos.toArray() }}>
        <color attach="background" args={[FOG]} />
        <fogExp2 attach="fog" args={[FOG, 0.062]} />
        <Suspense fallback={null}>
          <Environment files="/models/guide/gallery/env.hdr" environmentIntensity={0.28} />
          <Space plan={plan} reveal={reveal} rise={rise} tier={tier} reduced={reduced} stops={stops} byslug={byslug} />
          <Warmup onReady={onReady} />
        </Suspense>
        <IntroClock reveal={reveal} onDone={onIntroDone} />
        <RiseClock rise={rise} />
        <CameraRail poses={plan.poses} from={plan.from} maxSpeed={0.22} fov={40} />
        <Ticker />
        <Post tier={tier} />
      </Canvas>
      <div className="pm-veil" data-gone={ready ? "" : undefined} style={{ "--pm-load": progress / 100 } as CSSProperties}>
        <i />
      </div>
      <Overlay stops={stops} email={email} ready={ready} intro={intro} onExit={onExit} kind="Guide" />
    </div>
  );
}

function setRise(u: RevealUniforms, y: number, glow: number) {
  u.uRise.value = y;
  u.uGlow.value = glow;
}

/** The figure rises out of the floor as the sweep passes it, after the wireframe. */
function RiseClock({ rise }: { rise: RevealUniforms }) {
  useFrame(() => {
    if (!R.ready) return setRise(rise, R.reduced ? DONE : 0, 0);
    const t = R.introT;
    if (!R.intro || t >= INTRO.end) return setRise(rise, DONE, 0);
    const k = easeInOut(seg(t, 1.6, 4.0));
    setRise(rise, k * 1.95, 1 - seg(t, 3.6, 4.4));
  });
  return null;
}

function Space({ plan, reveal, rise, tier, reduced, stops, byslug }: { plan: GlassPlan; reveal: RevealUniforms; rise: RevealUniforms; tier: TierSettings; reduced: boolean; stops: SceneProps["stops"]; byslug: Map<string, SceneProps["projects"][number]> }) {
  const mats = useConcrete(reveal);
  const { stands, monoliths, portal } = plan;
  const last = stands[stands.length - 1];
  const zMid = (stands[0].at.z + last.at.z) / 2;
  const len = Math.abs(last.at.z - stands[0].at.z) + 30;
  const geos = useMemo(() => ({ mono: boxGeo(1.3, 8, 3.2, 2.4), post: boxGeo(0.45, 3.6, 0.45, 1.6), lintel: boxGeo(2.5, 0.45, 0.45, 1.6) }), []);
  const door = useMemo(() => withReveal(new THREE.MeshBasicMaterial({ map: doorwayTexture(), color: new THREE.Color(ACCENT), toneMapped: false }), reveal), [reveal]);
  const cubeFloor = useMemo(() => new THREE.MeshBasicMaterial({ color: "#2a2d33" }), []);
  const softbox = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffffff").multiplyScalar(2.2), toneMapped: false, side: THREE.DoubleSide, fog: false }), []);
  const warmbox = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(ACCENT).multiplyScalar(1.4), toneMapped: false, side: THREE.DoubleSide, fog: false }), []);
  const portalRot = Math.atan2(last.tangent.x, last.tangent.z);

  const wire = useMemo(() => {
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, ry = 0) =>
      new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(w, h, d));
    const set = [
      ...monoliths.map((m) => box(1.3, 8, 3.2, m.x, 4, m.z, m.r)),
      ...stands.filter((s) => s.screen).map((s) => box(SCREEN_W, SCREEN_W * 0.75, 0.04, s.screen!.pos.x, s.screen!.pos.y, s.screen!.pos.z, s.screen!.rotY)),
      box(2.5, 4.05, 0.45, portal.x, 2.02, portal.z, portalRot),
    ];
    return { boxes: [set], grid: { x: [-14, 14] as [number, number], z: [last.at.z - 8, stands[0].at.z + 12] as [number, number], step: 2 } };
  }, [monoliths, stands, portal, portalRot, last]);

  const projectAt = useMemo(() => {
    let k = 0;
    return stops.map((s) => (s.place === "project" ? k++ : -1));
  }, [stops]);
  const [here, setHere] = useState(-1);
  const screenLight = useRef<THREE.PointLight>(null);
  const glow = useRef(0);
  const floats = useRef<(THREE.Group | null)[]>([]);
  useFrame((state, dt) => {
    const at = restingAt();
    const h = at >= 0 && stands[at].screen ? at : -1;
    if (h !== here) setHere(h);
    const tgt = stands[Math.max(0, h >= 0 ? h : Math.round(R.p))];
    glow.current += ((h >= 0 ? 1 : 0) - glow.current) * (1 - Math.exp(-dt * (h >= 0 ? 1.5 : 5)));
    if (screenLight.current && tgt.screen) {
      screenLight.current.position.copy(tgt.screen.pos).lerp(tgt.at, 0.35).setY(1.6);
      screenLight.current.intensity = glow.current * 4;
    }
    // The screens hang in the air: a slow drift of a centimetre or two.
    if (!R.reduced) floats.current.forEach((g, i) => g && (g.position.y = Math.sin(state.clock.elapsedTime * 0.45 + i * 1.7) * 0.018));
  });

  return (
    <group>
      <Floor w={40} d={len} center={[0, 0, zMid]} tier={tier} reveal={reveal} />
      {/* Seen only by the figure's cube camera (layer 3), so its reflection has a floor. */}
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, zMid]} layers={3} material={cubeFloor}>
        <planeGeometry args={[40, len]} />
      </mesh>

      {/* Studio softboxes for the chrome: only the cube camera (layer 3) sees them,
          as in a product shot. They travel with the walk (Softboxes). */}
      <Softboxes plan={plan} white={softbox} warm={warmbox} />

      {monoliths.map((m, i) => (
        <mesh key={i} geometry={geos.mono} material={mats.dark} position={[m.x, 4, m.z]} rotation-y={m.r} />
      ))}

      {stands.map((s, k) => {
        const stop = stops[k];
        if (stop.place === "project" && s.screen) {
          const p = byslug.get(stop.slug!)!;
          const pi = projectAt[k];
          const top = s.screen.pos.clone().setY(9).addScaledVector(s.tangent, -1.2);
          return (
            <group key={stop.id}>
              <group position={s.screen.pos} rotation-y={s.screen.rotY}>
                <group ref={(g) => void (floats.current[pi] = g)}>
                  <Screen project={p} width={SCREEN_W} active={here === k} live={tier.liveMini && here === k} reveal={reveal} glow={() => undefined} />
                </group>
              </group>
              <Shaft top={top} bottom={s.at.clone().lerp(s.screen.pos, 0.45).setY(0)} r0={0.2} r1={1.25} strength={0.07} reveal={reveal} reduced={reduced} />
              <Pool at={s.at.clone().lerp(s.screen.pos, 0.4)} radius={1.8} strength={0.16} reveal={reveal} />
            </group>
          );
        }
        if (stop.place === "about" || stop.place === "intro") {
          return (
            <group key={stop.id}>
              <Shaft top={s.at.clone().setY(9)} bottom={s.at.clone()} r0={0.2} r1={1.3} strength={0.085} reveal={reveal} reduced={reduced} />
              <Pool at={s.at} radius={1.9} strength={0.24} reveal={reveal} />
            </group>
          );
        }
        return null;
      })}

      {/* Contact: a free-standing concrete frame with light beyond it. */}
      <group position={[portal.x, 0, portal.z]} rotation-y={portalRot}>
        <mesh geometry={geos.post} material={mats.slab} position={[-1.02, 1.8, 0]} />
        <mesh geometry={geos.post} material={mats.slab} position={[1.02, 1.8, 0]} />
        <mesh geometry={geos.lintel} material={mats.slab} position={[0, 3.82, 0]} />
        <mesh material={door} position={[0, 1.8, 0.05]} rotation-y={Math.PI}>
          <planeGeometry args={[1.6, 3.6]} />
        </mesh>
      </group>
      <Pool at={portal.clone().addScaledVector(last.tangent, -1.4)} radius={2.4} strength={0.2} color={ACCENT} reveal={reveal} />

      <Suspense fallback={null}>
        <Figure plan={plan} tier={tier} rise={rise} />
      </Suspense>

      <pointLight ref={screenLight} color="#e8ecff" intensity={0} distance={6} decay={1.8} />
      <spotLight color="#ffe9c9" intensity={22} angle={0.7} penumbra={1} distance={30} decay={1.4} position={[0, 9, zMid + 6]} />
      <directionalLight color="#c2cadb" intensity={0.5} position={[-6, 6, 8]} />

      <Wireframe boxes={wire.boxes} grid={wire.grid} reveal={reveal} />
      <Dust count={tier.dust} box={[16, 6, 22]} reduced={reduced} />
      <Mist center={[0, 0, zMid]} size={[40, len]} reduced={reduced} reveal={reveal} />
    </group>
  );
}

/** Long light strips above and beside the figure, visible to its reflections only. */
function Softboxes({ plan, white, warm }: { plan: GlassPlan; white: THREE.Material; warm: THREE.Material }) {
  const g = useRef<THREE.Group>(null);
  const tmp = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const n = plan.stands.length;
    plan.path.getPoint(n <= 1 ? 0 : THREE.MathUtils.clamp(R.p / (n - 1), 0, 1), tmp);
    g.current?.position.set(tmp.x, 0, tmp.z);
  });
  return (
    <group ref={g}>
      <mesh layers={3} material={white} position={[0, 4.2, 0]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[0.9, 7]} />
      </mesh>
      <mesh layers={3} material={white} position={[-3.2, 1.8, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[6, 0.35]} />
      </mesh>
      <mesh layers={3} material={warm} position={[3.4, 1.4, -1]} rotation-y={-Math.PI / 2}>
        <planeGeometry args={[3, 2.4]} />
      </mesh>
    </group>
  );
}
