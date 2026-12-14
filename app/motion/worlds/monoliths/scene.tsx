"use client";

import { Environment, Lightformer, MeshReflectorMaterial, Text } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useMemo, useRef } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { PROJECTS } from "../../projects";
import { DPR } from "../_kit/quality";
import { smooth, stepRig, type Rig } from "../_kit/rig";
import type { SceneProps, SceneTier } from "../_kit/shell";
import { STOPS } from "../_kit/stops";
import { FONT_LIGHT, LiveScreen, Post, useProjectTextures, Warm } from "../_kit/three";

/**
 * C — Monolith Field. A near-black void in fog over a dark mirror floor.
 * Seven tall slabs of dark stone, one per project, each with its screen set
 * into the face; the screen is the only real light (a rect light rides with
 * the camera to the slab it rests on, plus a faked pool of light on the
 * floor). Each project's name stands huge in the fog behind its slab. The
 * camera glides on one authored spline through all stops; About looks back
 * over the field from above, Contact faces the empty horizon.
 */
export const ACCENT = "#c9a46e";
const BG = "#050506";
const SLAB = { w: 3.9, h: 8, d: 0.42 };
const SCREEN = { w: 3.2, h: 2.4, y: 3.5 };
const FOV = 38;
/** The names hang in the fog above the copy, behind and left of their slab. */
const NAME_Y = 3.2;

type Slab = { pos: THREE.Vector3; rot: number; side: number };
const SLABS: Slab[] = PROJECTS.map((_, k) => {
  const side = k % 2 === 0 ? -1 : 1;
  return { pos: new THREE.Vector3(side * 2.4, 0, -14 - k * 13), rot: side * -0.22, side };
});
const fwd = (s: Slab) => new THREE.Vector3(Math.sin(s.rot), 0, Math.cos(s.rot));
const perp = (s: Slab) => new THREE.Vector3(Math.cos(s.rot), 0, -Math.sin(s.rot));
const screenAt = (s: Slab) => s.pos.clone().add(new THREE.Vector3(0, SCREEN.y, 0)).addScaledVector(fwd(s), SLAB.d / 2 + 0.012);

/** Camera and look-at point per stop, fitted to the viewport's aspect. */
function poses(aspect: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const portrait = aspect < 0.9;
  const pos: THREE.Vector3[] = [];
  const look: THREE.Vector3[] = [];
  pos.push(new THREE.Vector3(0, 1.7, 14));
  look.push(new THREE.Vector3(0, 3.2, -30));
  for (const s of SLABS) {
    // Far enough that the screen fills ~45 % of the height (or the width,
    // on a phone), and shifted so the slab sits right of the copy.
    const dist = Math.max(SCREEN.h / 0.46 / (2 * t), portrait ? (SCREEN.w * 1.18) / aspect / (2 * t) : 0);
    const shift = portrait ? 0 : -Math.min(1.9, 0.62 * dist * t * aspect);
    const base = screenAt(s).addScaledVector(perp(s), shift);
    pos.push(base.clone().addScaledVector(fwd(s), dist).add(new THREE.Vector3(0, portrait ? -1.2 : -0.15, 0)));
    look.push(base.clone().add(new THREE.Vector3(0, portrait ? -2.3 : -0.25, 0)));
  }
  const end = SLABS[SLABS.length - 1]!.pos;
  // About: high, looking back over the whole field.
  pos.push(new THREE.Vector3(9, 9.5, end.z - 16));
  look.push(new THREE.Vector3(-1, 1.5, end.z + 30));
  // Contact: low, facing the empty horizon beyond the last slab.
  pos.push(new THREE.Vector3(0, 1.2, end.z - 26));
  look.push(new THREE.Vector3(0, 2.4, end.z - 90));
  return { pos: new THREE.CatmullRomCurve3(pos, false, "centripetal"), look: new THREE.CatmullRomCurve3(look, false, "centripetal") };
}

/** A soft round pool of light, baked into a texture once. */
function poolTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.32)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const look = new THREE.Vector3();
const tmp = new THREE.Vector3();

type Curves = ReturnType<typeof poses>;
/** Place the camera for this frame (outside React: plain mutation). */
function drive(camera: THREE.Camera, rig: Rig, curves: Curves, now: number) {
  stepRig(rig);
  const u = Math.min(1, rig.p / (STOPS.length - 1));
  curves.pos.getPoint(u, camera.position);
  curves.look.getPoint(u, look);
  // Intro: from high above the field, down onto the path.
  const k = 1 - smooth(0, 1, rig.intro);
  if (k > 0) {
    camera.position.add(tmp.set(0, 15 * k * k, 26 * k));
    look.y -= 4 * k;
  }
  if (!rig.reduced) {
    // A slow breath and a touch of pointer parallax; never on reduced motion.
    camera.position.x += Math.sin(now * 0.21) * 0.05 + rig.px * 0.18;
    camera.position.y += Math.sin(now * 0.17) * 0.04 - rig.py * 0.1;
  }
  camera.lookAt(look);
}

function Rigged({ rig }: { rig: Rig }) {
  const { camera, size } = useThree();
  const curves = useMemo(() => poses(size.width / Math.max(1, size.height)), [size.width, size.height]);
  useFrame((state) => drive(camera, rig, curves, state.clock.elapsedTime));
  return null;
}

function Floor({ tier }: { tier: SceneTier }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -60]}>
      <planeGeometry args={[220, 220]} />
      {tier === "low" ? (
        <meshStandardMaterial color="#070708" roughness={0.6} metalness={0.4} />
      ) : (
        <MeshReflectorMaterial
          resolution={tier === "high" ? 1024 : 512}
          blur={[420, 140]}
          mixBlur={1}
          mixStrength={26}
          mixContrast={1.1}
          roughness={0.9}
          depthScale={1.1}
          minDepthThreshold={0.3}
          maxDepthThreshold={1.3}
          color="#1a1a1d"
          metalness={0.55}
          mirror={0.75}
        />
      )}
    </mesh>
  );
}

function Monoliths({ rig, tier, index }: { rig: Rig; tier: SceneTier; index: number }) {
  const tex = useProjectTextures(ACCENT);
  const pool = useMemo(() => poolTexture(), []);
  const screens = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const pools = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const lines = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const names = useRef<(THREE.Mesh | null)[]>([]);
  const area = useRef<THREE.RectAreaLight>(null);
  const horizon = useRef<THREE.MeshBasicMaterial>(null);
  const slabMat = useMemo(
    () => new THREE.MeshStandardMaterial({ color: "#0d0d0f", roughness: 0.42, metalness: 0.35, envMapIntensity: 0.6 }),
    [],
  );
  const slabGeo = useMemo(() => new THREE.BoxGeometry(SLAB.w, SLAB.h, SLAB.d), []);

  useFrame((_, dt) => {
    const near = rig.p - 1; // continuous project index
    SLABS.forEach((s, k) => {
      // Screens power on one by one during the intro; the one the camera
      // is at burns brighter than the rest (and only it reaches bloom).
      const on = smooth(0.25 + k * 0.07, 0.45 + k * 0.07, rig.intro);
      const focus = Math.max(0, 1 - Math.abs(near - k));
      const m = screens.current[k];
      if (m) m.color.setScalar(on * (0.42 + 0.95 * focus));
      const pm = pools.current[k];
      if (pm) pm.opacity = on * (0.08 + 0.22 * focus) * (tier === "low" ? 0.55 : 1);
      const lm = lines.current[k];
      if (lm) lm.opacity = THREE.MathUtils.damp(lm.opacity, Math.round(rig.index - 1) === k ? 1 : 0, 3, dt);
      const nm = names.current[k];
      // A name rises out of the floor as you near its slab and sinks away
      // after, so only one stands in the fog at a time.
      if (nm) {
        nm.position.y = NAME_Y - 1.6 * (1 - smooth(0, 1, focus));
        (nm as unknown as { fillOpacity: number }).fillOpacity = 0.75 * smooth(0.25, 1, focus) * smooth(0.5, 1, rig.intro);
      }
    });
    // The horizon line belongs to Contact alone.
    if (horizon.current) horizon.current.opacity = smooth(STOPS.length - 1.6, STOPS.length - 1, rig.p);
    // The screen light rides with the camera from slab to slab.
    const a = area.current;
    if (a) {
      const kk = Math.min(SLABS.length - 1, Math.max(0, near));
      const i0 = Math.floor(kk);
      const i1 = Math.min(SLABS.length - 1, i0 + 1);
      const f = kk - i0;
      const p0 = screenAt(SLABS[i0]!).addScaledVector(fwd(SLABS[i0]!), 0.05);
      const p1 = screenAt(SLABS[i1]!).addScaledVector(fwd(SLABS[i1]!), 0.05);
      a.position.lerpVectors(p0, p1, f);
      // A rect light shines down its -z: turn it to face out of the slab.
      a.rotation.y = THREE.MathUtils.lerp(SLABS[i0]!.rot, SLABS[i1]!.rot, f) + Math.PI;
      a.intensity = 7 * smooth(0.3, 0.7, rig.intro) * Math.max(0.2, 1 - Math.max(0, rig.p - SLABS.length) * 0.8);
    }
  });

  return (
    <>
      <rectAreaLight ref={area} width={SCREEN.w} height={SCREEN.h} color="#dfe5ff" intensity={0} />
      {SLABS.map((s, k) => {
        const p = PROJECTS[k]!;
        const f = fwd(s);
        const back = s.pos.clone().addScaledVector(f, -15).addScaledVector(perp(s), -SLAB.w / 2 - 1.6);
        return (
          <group key={p.slug}>
            <group position={s.pos} rotation-y={s.rot}>
              <mesh geometry={slabGeo} material={slabMat} position-y={SLAB.h / 2} />
              <mesh position={[0, SCREEN.y, SLAB.d / 2 + 0.006]}>
                <planeGeometry args={[SCREEN.w, SCREEN.h]} />
                <meshBasicMaterial ref={(m) => void (screens.current[k] = m)} map={tex[k]} toneMapped={false} color="black" />
              </mesh>
              {/* One accent hairline under the screen of the slab you are at. */}
              <mesh position={[0, SCREEN.y - SCREEN.h / 2 - 0.22, SLAB.d / 2 + 0.006]}>
                <planeGeometry args={[SCREEN.w * 0.25, 0.012]} />
                <meshBasicMaterial ref={(m) => void (lines.current[k] = m)} color={ACCENT} transparent opacity={0} toneMapped={false} />
              </mesh>
              <mesh rotation-x={-Math.PI / 2} position={[0, 0.015, 2.4]}>
                <planeGeometry args={[7, 6]} />
                <meshBasicMaterial
                  ref={(m) => void (pools.current[k] = m)}
                  map={pool}
                  color="#cdd6ff"
                  transparent
                  opacity={0}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </mesh>
            </group>
            {/* The name, huge and upright in the fog behind its slab. */}
            <Text
              ref={(m: THREE.Mesh | null) => void (names.current[k] = m)}
              font={FONT_LIGHT}
              fontSize={4.6}
              letterSpacing={-0.05}
              anchorX="right"
              anchorY="bottom"
              position={[back.x, NAME_Y, back.z]}
              rotation-y={s.rot}
              color="#77726a"
              fillOpacity={0}
            >
              {p.title}
            </Text>
          </group>
        );
      })}
      {/* Contact: one accent line on the horizon. */}
      <mesh position={[0, 2.4, SLABS[SLABS.length - 1]!.pos.z - 110]}>
        <planeGeometry args={[60, 0.06]} />
        <meshBasicMaterial ref={horizon} color={ACCENT} toneMapped={false} fog={false} transparent opacity={0} />
      </mesh>
      {tier !== "low" && <LiveAt rig={rig} index={index} />}
    </>
  );
}

/** The live miniature, placed on the slab the camera rests on. */
function LiveAt({ rig, index }: { rig: Rig; index: number }) {
  const k = Math.min(SLABS.length - 1, Math.max(0, index - 1));
  const s = SLABS[k]!;
  const at = screenAt(s).addScaledVector(fwd(s), 0.004);
  return (
    <group position={at} rotation-y={s.rot}>
      <LiveScreen rig={rig} index={index} width={SCREEN.w} />
    </group>
  );
}

/** A small deterministic random (mulberry32), so renders stay pure. */
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function Dust({ count }: { count: number }) {
  const ref = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const a = new Float32Array(count * 3);
    const rnd = seeded(7);
    for (let i = 0; i < count; i++) {
      a[i * 3] = (rnd() - 0.5) * 22;
      a[i * 3 + 1] = rnd() * 6;
      a[i * 3 + 2] = 16 - rnd() * 130;
    }
    g.setAttribute("position", new THREE.BufferAttribute(a, 3));
    return g;
  }, [count]);
  useFrame((s) => {
    if (ref.current) ref.current.position.y = Math.sin(s.clock.elapsedTime * 0.08) * 0.4;
  });
  return (
    <points ref={ref} geometry={geo}>
      <pointsMaterial size={0.035} color="#bdb6aa" transparent opacity={0.3} depthWrite={false} sizeAttenuation />
    </points>
  );
}

export default function MonolithScene({ rig, tier, index, onReady }: SceneProps) {
  useMemo(() => RectAreaLightUniformsLib.init(), []);
  return (
    <Canvas
      dpr={DPR[tier]}
      gl={{ antialias: tier !== "high", powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.1, far: 220, position: [0, 16, 40] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
      }}
    >
      <color attach="background" args={[BG]} />
      <fogExp2 attach="fog" args={[BG, tier === "low" ? 0.028 : 0.034]} />
      <hemisphereLight args={["#8d96a6", "#000000", 0.07]} />
      <directionalLight position={[-8, 12, -40]} intensity={0.35} color="#9fb0c8" />
      <Rigged rig={rig} />
      <Suspense fallback={null}>
        {tier !== "low" && (
          <Environment resolution={64} frames={1} environmentIntensity={0.5}>
            <Lightformer form="rect" intensity={1.2} position={[0, 6, -6]} rotation-x={Math.PI / 2} scale={[10, 3, 1]} />
            <Lightformer form="rect" intensity={0.6} color="#dfe5ff" position={[-6, 2, 4]} rotation-y={Math.PI / 2.4} scale={[3, 5, 1]} />
          </Environment>
        )}
        <Floor tier={tier} />
        <Monoliths rig={rig} tier={tier} index={index} />
        <Dust count={tier === "low" ? 120 : 420} />
        <Warm onReady={onReady} />
      </Suspense>
      <Post tier={tier} intensity={0.55} />
    </Canvas>
  );
}
