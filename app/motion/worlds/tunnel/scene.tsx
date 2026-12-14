"use client";

import { MeshReflectorMaterial } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PROJECTS } from "../../projects";
import { DPR } from "../_kit/quality";
import { smooth, stepRig, type Rig } from "../_kit/rig";
import type { SceneProps, SceneTier } from "../_kit/shell";
import { STOPS } from "../_kit/stops";
import { LiveScreen, Post, useProjectTextures, Warm } from "../_kit/three";

/**
 * E — Light Tunnel. A corridor of thin light frames (one instanced mesh,
 * one small shader) over a black mirror floor, fading into fog. Scroll flies
 * the camera down it. Each project is a gate: a small accent frame around
 * a dark screen that, as you arrive, opens out to the tunnel's full size
 * while the screen behind it powers on. One accent, fully procedural; the
 * intro is a wave of light running away from you down the corridor.
 */
export const ACCENT = "#ff5a1f";
const BG = "#040405";
const W = 7.2;
const H = 4.4;
const BAR = 0.022;
const SCREEN = { w: 3.2, h: 2.4, x: 1.25, y: 2.05 };
const GATE_Z = PROJECTS.map((_, k) => -20 - k * 22);
const LAST = GATE_Z[GATE_Z.length - 1]!;
const END = LAST - 34;
const FOV = 40;
const DENSITY = 0.04;

const vert = /* glsl */ `
  attribute float aGate;
  varying float vGate;
  varying float vZ;
  varying float vDepth;
  void main() {
    vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vec4 view = viewMatrix * world;
    vGate = aGate;
    vZ = world.z;
    vDepth = -view.z;
    gl_Position = projectionMatrix * view;
  }
`;
const frag = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uAccent;
  uniform vec3 uFog;
  uniform float uDensity;
  uniform float uWave;
  uniform float uBoost;
  varying float vGate;
  varying float vZ;
  varying float vDepth;
  void main() {
    // The intro wave: frames behind the front are lit, the rest still dark.
    float lit = smoothstep(uWave - 0.5, uWave + 5.0, vZ);
    vec3 col = mix(uBase * (0.42 + uBoost), uAccent * 1.15, vGate) * lit;
    float f = 1.0 - exp(-uDensity * uDensity * vDepth * vDepth);
    gl_FragColor = vec4(mix(col, uFog, f), 1.0);
  }
`;

function barMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    uniforms: {
      uBase: { value: new THREE.Color("#d9dde6") },
      uAccent: { value: new THREE.Color(ACCENT) },
      uFog: { value: new THREE.Color(BG) },
      uDensity: { value: DENSITY },
      uWave: { value: 20 },
      uBoost: { value: 0 },
    },
    toneMapped: false,
  });
}

/** Four bars of a w×h frame centred at (x, y, z), into `m` at slot i. */
const o = new THREE.Object3D();
function frame(m: THREE.InstancedMesh, i: number, x: number, y: number, z: number, w: number, h: number, t = BAR) {
  const bars: [number, number, number, number][] = [
    [x, y + h / 2, w + t, t],
    [x, y - h / 2, w + t, t],
    [x - w / 2, y, t, h + t],
    [x + w / 2, y, t, h + t],
  ];
  bars.forEach(([bx, by, sx, sy], j) => {
    o.position.set(bx, by, z);
    o.scale.set(sx, sy, t);
    o.updateMatrix();
    m.setMatrixAt(i * 4 + j, o.matrix);
  });
}

function poses(aspect: number) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const portrait = aspect < 0.9;
  const dist = Math.max(SCREEN.h / 0.46 / (2 * t), portrait ? (SCREEN.w * 1.15) / aspect / (2 * t) : 0);
  const pos: THREE.Vector3[] = [new THREE.Vector3(0, 1.75, 9)];
  const look: THREE.Vector3[] = [new THREE.Vector3(0, 1.95, -30)];
  for (const z of GATE_Z) {
    const x = portrait ? SCREEN.x : 0;
    pos.push(new THREE.Vector3(x, portrait ? 1.6 : 1.85, z + dist));
    look.push(new THREE.Vector3(x, portrait ? 1.0 : 1.95, z - 12));
  }
  // About: out past the last gate, turned to look back up the corridor.
  pos.push(new THREE.Vector3(portrait ? 4.5 : 5.5, 3.2, LAST - 24));
  look.push(new THREE.Vector3(portrait ? 0 : -2.2, 1.6, LAST + 6));
  // Contact: in front of the exit, one accent frame standing alone.
  pos.push(new THREE.Vector3(0, 1.9, END + 7.5));
  look.push(new THREE.Vector3(0, 2.1, END - 20));
  return { pos: new THREE.CatmullRomCurve3(pos, false, "centripetal", 0.3), look: new THREE.CatmullRomCurve3(look, false, "centripetal", 0.3) };
}

const look = new THREE.Vector3();
type Curves = ReturnType<typeof poses>;
type Motion = { prev: number; speed: number };
/** Place the camera and feed the bar shader (outside React: plain mutation). */
function drive(camera: THREE.PerspectiveCamera, rig: Rig, curves: Curves, mats: THREE.ShaderMaterial[], m: Motion, now: number, dt: number) {
  stepRig(rig);
  const u = Math.min(1, rig.p / (STOPS.length - 1));
  curves.pos.getPoint(u, camera.position);
  curves.look.getPoint(u, look);
  // Intro: dolly in from outside the mouth while the light runs ahead.
  const k = 1 - smooth(0, 1, rig.intro);
  camera.position.z += 14 * k * k;
  camera.position.y += 0.8 * k;
  if (!rig.reduced) {
    camera.position.x += Math.sin(now * 0.23) * 0.04 + rig.px * 0.15;
    camera.position.y += Math.sin(now * 0.19) * 0.03 - rig.py * 0.08;
  }
  camera.lookAt(look);
  // Speed: a few degrees of FOV and a little more light in the frames.
  const v = dt > 0 ? Math.abs(rig.p - m.prev) / dt : 0;
  m.prev = rig.p;
  m.speed = THREE.MathUtils.damp(m.speed, Math.min(1, v * 0.9), 6, dt);
  const fov = FOV + (rig.reduced ? 0 : 7 * m.speed);
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  const wave = THREE.MathUtils.lerp(16, END - 40, smooth(0.05, 0.85, rig.intro));
  for (const mat of mats) {
    mat.uniforms.uWave!.value = wave;
    mat.uniforms.uBoost!.value = m.speed * 0.6;
  }
}

function Rigged({ rig, mats }: { rig: Rig; mats: THREE.ShaderMaterial[] }) {
  const { camera, size } = useThree();
  const curves = useMemo(() => poses(size.width / Math.max(1, size.height)), [size.width, size.height]);
  const motion = useRef<Motion>({ prev: 0, speed: 0 });
  useFrame((state, dt) => drive(camera as THREE.PerspectiveCamera, rig, curves, mats, motion.current, state.clock.elapsedTime, dt));
  return null;
}

function Tunnel({ rig, tier, index }: { rig: Rig; tier: SceneTier; index: number }) {
  const tex = useProjectTextures(ACCENT);
  const step = tier === "low" ? 3.2 : 2.2;
  const zs = useMemo(() => {
    const out: number[] = [];
    for (let z = 4; z > LAST - 10; z -= step) {
      // Leave room around each gate so its own frame reads alone.
      if (GATE_Z.some((g) => Math.abs(z - g) < step * 0.6)) continue;
      out.push(z);
    }
    return out;
  }, [step]);
  const frameMat = useMemo(() => barMaterial(), []);
  const gateMat = useMemo(() => barMaterial(), []);
  // One geometry each: the per-instance aGate attribute lives on it.
  const boxes = useMemo(() => [0, 1, 2].map(() => new THREE.BoxGeometry(1, 1, 1)), []);
  const frames = useRef<THREE.InstancedMesh>(null);
  const gates = useRef<THREE.InstancedMesh>(null);
  const screens = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  const exit = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = frames.current;
    if (!m) return;
    zs.forEach((z, i) => frame(m, i, 0, H / 2 + BAR, z, W, H));
    m.instanceMatrix.needsUpdate = true;
    m.geometry.setAttribute("aGate", new THREE.InstancedBufferAttribute(new Float32Array(zs.length * 4), 1));
    const g = gates.current!;
    g.geometry.setAttribute("aGate", new THREE.InstancedBufferAttribute(new Float32Array(GATE_Z.length * 4).fill(1), 1));
    const e = exit.current!;
    frame(e, 0, 0.9, H * 0.43, END, W * 0.5, H * 0.86, 0.03);
    e.instanceMatrix.needsUpdate = true;
    e.geometry.setAttribute("aGate", new THREE.InstancedBufferAttribute(new Float32Array(4).fill(1), 1));
  }, [zs]);

  const open = useRef(GATE_Z.map(() => 0));
  useFrame((_, dt) => {
    const g = gates.current;
    if (!g) return;
    const near = rig.p - 1;
    GATE_Z.forEach((z, k) => {
      // A gate opens as you arrive and closes behind you (fast, like any exit).
      const target = rig.intro < 1 ? 0 : Math.abs(near - k) < 0.35 ? 1 : 0;
      const o0 = open.current[k]!;
      const o1 = rig.reduced ? target : THREE.MathUtils.damp(o0, target, target > o0 ? 2.2 : 5, dt);
      open.current[k] = o1;
      const e = 1 - Math.pow(1 - o1, 3);
      // Open, the frame has swept out past the edges of the view.
      const w = THREE.MathUtils.lerp(SCREEN.w + 0.24, W * 2.1, e);
      const h = THREE.MathUtils.lerp(SCREEN.h + 0.24, H * 2.1, e);
      const x = THREE.MathUtils.lerp(SCREEN.x, 0, e);
      const y = THREE.MathUtils.lerp(SCREEN.y, H / 2, e);
      frame(g, k, x, y, z, w, h, THREE.MathUtils.lerp(0.028, BAR * 1.3, e));
      const m = screens.current[k];
      const on = smooth(0.3 + k * 0.05, 0.6 + k * 0.05, rig.intro);
      if (m) m.color.setScalar(on * (0.16 + 1.05 * smooth(0.15, 0.9, o1)));
    });
    g.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={frames} args={[boxes[0], frameMat, zs.length * 4]} frustumCulled={false} />
      <instancedMesh ref={gates} args={[boxes[1], gateMat, GATE_Z.length * 4]} frustumCulled={false} />
      <instancedMesh ref={exit} args={[boxes[2], gateMat, 4]} frustumCulled={false} />
      {GATE_Z.map((z, k) => (
        <mesh key={PROJECTS[k]!.slug} position={[SCREEN.x, SCREEN.y, z - 0.35]}>
          <planeGeometry args={[SCREEN.w, SCREEN.h]} />
          <meshBasicMaterial ref={(m) => void (screens.current[k] = m)} map={tex[k]} toneMapped={false} color="black" />
        </mesh>
      ))}
      {tier !== "low" && (
        <group position={[SCREEN.x, SCREEN.y, GATE_Z[Math.min(GATE_Z.length - 1, Math.max(0, index - 1))]! - 0.345]}>
          <LiveScreen rig={rig} index={index} width={SCREEN.w} />
        </group>
      )}
      <Rigged rig={rig} mats={[frameMat, gateMat]} />
    </>
  );
}

function Floor({ tier }: { tier: SceneTier }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[0, 0, -90]}>
      <planeGeometry args={[60, 260]} />
      {tier === "low" ? (
        <meshBasicMaterial color="#050506" />
      ) : (
        <MeshReflectorMaterial
          resolution={tier === "high" ? 1024 : 512}
          blur={[260, 80]}
          mixBlur={0.9}
          mixStrength={30}
          mixContrast={1.1}
          roughness={0.55}
          depthScale={0.9}
          minDepthThreshold={0.25}
          maxDepthThreshold={1.2}
          color="#202024"
          metalness={0.6}
          mirror={0.85}
        />
      )}
    </mesh>
  );
}

export default function TunnelScene({ rig, tier, index, onReady }: SceneProps) {
  return (
    <Canvas
      dpr={DPR[tier]}
      gl={{ antialias: tier !== "high", powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.1, far: 200, position: [0, 2.5, 24] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
      }}
    >
      <color attach="background" args={[BG]} />
      <fogExp2 attach="fog" args={[BG, DENSITY]} />
      <Suspense fallback={null}>
        <Floor tier={tier} />
        <Tunnel rig={rig} tier={tier} index={index} />
        <Warm onReady={onReady} />
      </Suspense>
      <Post tier={tier} intensity={0.8} />
    </Canvas>
  );
}
