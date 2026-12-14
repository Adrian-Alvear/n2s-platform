"use client";

import { Environment, Html, Lightformer, useGLTF, useTexture } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { PROJECTS } from "../../projects";
import { SignatureStage } from "../../kinetic/signature";
import { DPR } from "../_kit/quality";
import { atRest, smooth, stepRig, type Rig } from "../_kit/rig";
import { type SceneProps, type SceneTier, StopCopy } from "../_kit/shell";
import { pad, type Stop, STOPS } from "../_kit/stops";
import { Post, projectAt, useProjectTextures, Warm } from "../_kit/three";
import "./desk.css";

/**
 * D — Night Studio Desk. A dark room at night: a walnut desk under a warm
 * arm lamp, a monitor, a keyboard, a small succulent, moonlight on the wall.
 * The camera starts wide and pushes into the monitor, where the site lives:
 * a nav of every place and the current one (the intro line, a project with
 * its live K15 miniature, About, Contact) as real DOM on the screen. Step
 * back (Esc, or scrolling back from the first place) pulls out to the room.
 * The lamp and the screen are the only lights; the lamp's shadow is drawn
 * once and kept (baked), not re-rendered per frame.
 *
 * Lamp and plant: Poly Haven, CC0 (public/models/worlds/CREDITS.md).
 */
export const ACCENT = "#e7a35a";
const BG = "#060607";
const DESK_Y = 0.75;
const SCREEN = { w: 0.62, h: 0.62 * (9 / 16), x: 0.04, y: DESK_Y + 0.33, z: -0.17 };
/** The screen's DOM is 1280×720 px. */
const PX = { w: 1280, h: 720 };
const FOV = 34;
const ROOM = { pos: new THREE.Vector3(1.05, 1.32, 1.32), look: new THREE.Vector3(-0.08, 0.98, -0.16) };
const WIDE = { pos: new THREE.Vector3(1.9, 1.7, 2.55), look: new THREE.Vector3(-0.1, 0.95, -0.2) };

function screenPose(aspect: number, low: boolean) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const fit = Math.max(SCREEN.h / 2 / t, SCREEN.w / 2 / aspect / t);
  const dist = fit * (low ? 1.05 : 1.035);
  // On a phone the screen sits in the upper half, over the copy.
  const drop = low ? Math.max(0, (dist * t) - SCREEN.h / 2) * 0.62 : 0;
  return {
    pos: new THREE.Vector3(SCREEN.x, SCREEN.y - drop, SCREEN.z + dist),
    look: new THREE.Vector3(SCREEN.x, SCREEN.y - drop, SCREEN.z),
  };
}

const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
/** Camera for this frame: wide → screen during the intro, screen ↔ room after. */
function drive(camera: THREE.Camera, rig: Rig, shot: ReturnType<typeof screenPose>, now: number) {
  stepRig(rig);
  // Intro: hold wide while the lamp comes on, then push into the screen.
  const push = smooth(0.32, 1, rig.intro);
  const k = push * push * (3 - 2 * push);
  pos.lerpVectors(WIDE.pos, shot.pos, k);
  look.lerpVectors(WIDE.look, shot.look, k);
  // Step back: out to the room on an arc, not a straight line.
  const o = rig.o;
  if (o > 0) {
    a.lerpVectors(shot.pos, ROOM.pos, o);
    a.y += Math.sin(o * Math.PI) * 0.12;
    b.lerpVectors(shot.look, ROOM.look, o);
    pos.copy(a);
    look.copy(b);
  }
  if (!rig.reduced) {
    // Very little life in the room, less still at the screen.
    const amp = 0.004 + 0.02 * Math.max(1 - push, o);
    pos.x += Math.sin(now * 0.2) * amp + rig.px * amp * 1.6;
    pos.y += Math.sin(now * 0.16) * amp * 0.6 - rig.py * amp;
  }
  camera.position.copy(pos);
  camera.lookAt(look);
}

function Rigged({ rig, low }: { rig: Rig; low: boolean }) {
  const { camera, size } = useThree();
  const shot = useMemo(() => screenPose(size.width / Math.max(1, size.height), low), [size.width, size.height, low]);
  useFrame((s) => drive(camera, rig, shot, s.clock.elapsedTime));
  return null;
}

/** Draw the shadow map a couple of times while things settle, then stop. */
function bakeShadows(gl: THREE.WebGLRenderer) {
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const t = setTimeout(() => (gl.shadowMap.needsUpdate = true), 600);
  return () => clearTimeout(t);
}

function prepWood(wood: Record<"map" | "roughnessMap" | "normalMap", THREE.Texture>) {
  for (const t of Object.values(wood)) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1.6, 0.8);
    t.anisotropy = 8;
  }
  wood.map.colorSpace = THREE.SRGBColorSpace;
}

/** Lamp light and screen light, both driven by the intro and the room view. */
function Lights({ rig, tier }: { rig: Rig; tier: SceneTier }) {
  const spot = useRef<THREE.SpotLight>(null);
  const screen = useRef<THREE.RectAreaLight>(null);
  const bulb = useRef<THREE.PointLight>(null);
  const { gl } = useThree();
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(-0.12, DESK_Y, 0.06);
    return o;
  }, []);
  // The shadow is drawn while the lamp comes on, then kept: baked.
  useEffect(() => bakeShadows(gl), [gl]);
  useFrame(() => {
    const lamp = smooth(0.06, 0.2, rig.intro);
    const glow = smooth(0.22, 0.5, rig.intro);
    if (spot.current) spot.current.intensity = 5.5 * lamp;
    if (bulb.current) bulb.current.intensity = 0.25 * lamp;
    if (screen.current) screen.current.intensity = 2.2 * glow;
  });
  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={spot}
        position={[-0.42, 1.32, -0.02]}
        target={target}
        color="#ffbf7a"
        angle={0.72}
        penumbra={1}
        decay={2}
        distance={4}
        intensity={0}
        castShadow={tier === "high"}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-radius={6}
      />
      <pointLight ref={bulb} position={[-0.42, 1.36, -0.02]} color="#ffb46a" intensity={0} distance={1.2} decay={2} />
      <rectAreaLight
        ref={screen}
        position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.02]}
        width={SCREEN.w}
        height={SCREEN.h}
        color="#cfdcff"
        intensity={0}
      />
      {/* Moonlight from a window off to the left. */}
      <directionalLight position={[-3, 2.6, 1.2]} intensity={0.22} color="#7f93c4" />
    </>
  );
}

function Props({ tier }: { tier: SceneTier }) {
  const lamp = useGLTF("/models/worlds/lamp/desk_lamp_arm_01.gltf");
  const plant = useGLTF("/models/worlds/plant/potted_plant_04.gltf");
  const wood = useTexture({
    map: "/models/worlds/desk/walnut_diff.jpg",
    roughnessMap: "/models/worlds/desk/walnut_rough.jpg",
    normalMap: "/models/worlds/desk/walnut_nor_gl.jpg",
  });
  useMemo(() => prepWood(wood), [wood]);
  const lampScene = useMemo(() => {
    const s = lamp.scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = tier === "high";
      const mat = m.material as THREE.MeshStandardMaterial;
      if (!mat.name.endsWith("_light")) {
        // Matte black paint instead of the scan's orange: one accent only,
        // and it belongs to the light, not the lamp.
        const black = mat.clone();
        black.map = null;
        black.color.set("#202024");
        m.material = black;
      } else {
        // The bulb: brighter than white, so bloom catches it.
        m.material = new THREE.MeshBasicMaterial({ color: new THREE.Color("#ffd8a8").multiplyScalar(3), toneMapped: false });
      }
    });
    return s;
  }, [lamp, tier]);
  const plantScene = useMemo(() => {
    const s = plant.scene.clone(true);
    s.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.castShadow = tier === "high";
    });
    return s;
  }, [plant, tier]);

  const keys = useRef<THREE.InstancedMesh>(null);
  const COLS = 15;
  const ROWS = 5;
  useEffect(() => {
    const m = keys.current;
    if (!m) return;
    const o = new THREE.Object3D();
    let i = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const w = r === ROWS - 1 && c >= 4 && c <= 9 ? 0 : 1;
        o.position.set((c - (COLS - 1) / 2) * 0.0215, 0, (r - (ROWS - 1) / 2) * 0.0215);
        o.scale.set(w ? 1 : 0.001, 1, 1);
        o.updateMatrix();
        m.setMatrixAt(i++, o.matrix);
      }
    m.instanceMatrix.needsUpdate = true;
  }, []);

  const metal = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1b1c1f", metalness: 0.85, roughness: 0.38 }), []);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#0d0d0f", metalness: 0.3, roughness: 0.55 }), []);

  return (
    <>
      {/* Room: a plaster wall and a floor, both nearly black. */}
      <mesh position={[0, 1.4, -0.56]} receiveShadow>
        <planeGeometry args={[7, 2.8]} />
        <meshStandardMaterial color="#17171a" roughness={0.95} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[7, 6]} />
        <meshStandardMaterial color="#0b0b0c" roughness={0.9} />
      </mesh>
      {/* Desk: a walnut top on two dark slab legs. */}
      <mesh position={[0, DESK_Y - 0.0175, -0.04]} receiveShadow castShadow={tier === "high"}>
        <boxGeometry args={[1.7, 0.035, 0.76]} />
        <meshStandardMaterial {...wood} roughness={0.75} normalScale={new THREE.Vector2(0.4, 0.4)} />
      </mesh>
      {[-0.78, 0.78].map((x) => (
        <mesh key={x} position={[x, (DESK_Y - 0.035) / 2, -0.04]} material={dark}>
          <boxGeometry args={[0.04, DESK_Y - 0.035, 0.68]} />
        </mesh>
      ))}
      {/* Monitor: bezel, stand, base. */}
      <group>
        <mesh position={[SCREEN.x, SCREEN.y, SCREEN.z - 0.012]} material={metal} castShadow={tier === "high"}>
          <boxGeometry args={[SCREEN.w + 0.018, SCREEN.h + 0.018, 0.022]} />
        </mesh>
        <mesh position={[SCREEN.x, DESK_Y + 0.12, SCREEN.z - 0.05]} material={metal}>
          <boxGeometry args={[0.05, 0.24, 0.018]} />
        </mesh>
        <mesh position={[SCREEN.x, DESK_Y + 0.004, SCREEN.z - 0.04]} material={metal} receiveShadow>
          <boxGeometry args={[0.24, 0.008, 0.17]} />
        </mesh>
      </group>
      {/* Keyboard: a low aluminium body and a field of keys. */}
      <group position={[0.02, DESK_Y, 0.14]} rotation-y={-0.03}>
        <mesh position-y={0.006} material={metal} receiveShadow castShadow={tier === "high"}>
          <boxGeometry args={[0.34, 0.012, 0.125]} />
        </mesh>
        <instancedMesh ref={keys} args={[undefined, undefined, COLS * ROWS]} position-y={0.0145} castShadow={tier === "high"}>
          <boxGeometry args={[0.0175, 0.005, 0.0175]} />
          <meshStandardMaterial color="#141417" roughness={0.6} metalness={0.1} />
        </instancedMesh>
      </group>
      <primitive object={lampScene} position={[-0.56, DESK_Y, -0.08]} rotation-y={-Math.PI / 2 + 0.25} scale={0.85} />
      <primitive object={plantScene} position={[0.6, DESK_Y, -0.18]} rotation-y={0.6} scale={1.15} />
    </>
  );
}

/** The screen's own glow, under the DOM (and what the phone tier shows). */
function Glass({ rig, tier, index }: { rig: Rig; tier: SceneTier; index: number }) {
  const tex = useProjectTextures(ACCENT);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const k = projectAt(index);
  useFrame(() => {
    const on = smooth(0.22, 0.5, rig.intro);
    if (mat.current) mat.current.color.setScalar(on * (tier === "low" && k >= 0 ? 1.0 : 0.16));
  });
  return (
    <mesh position={[SCREEN.x, SCREEN.y, SCREEN.z]}>
      <planeGeometry args={[SCREEN.w, SCREEN.h]} />
      {/* The phone tier shows the project's screenshot or name plate here;
          the map is always set there, so the program never has to change. */}
      <meshBasicMaterial ref={mat} color="black" toneMapped={false} map={tier === "low" ? tex[Math.max(0, k)] : null} />
    </mesh>
  );
}

/** The site, on the screen: nav of every place, the current place beside it. */
function Site({ rig, index, go }: { rig: Rig; index: number; go: (i: number) => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState<Stop>(STOPS[index]!);
  const stop = STOPS[index]!;
  const leaving = stop.key !== shown.key;
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setShown(stop), 180);
    return () => clearTimeout(t);
  }, [stop, leaving]);
  const k = projectAt(index);
  const [mini, setMini] = useState(k >= 0 ? k : 0);
  if (k >= 0 && k !== mini) setMini(k);
  useFrame(() => {
    // The screen switches on with the intro; the miniature only at rest.
    const el = wrap.current;
    if (!el) return;
    const on = rig.intro > 0.3;
    if (el.hasAttribute("data-on") !== on) el.toggleAttribute("data-on", on);
    const still = atRest(rig) || rig.o > 0;
    if (el.hasAttribute("data-still") !== still) el.toggleAttribute("data-still", still);
  });
  return (
    <Html
      transform
      position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.0015]}
      distanceFactor={(SCREEN.w / PX.w) * 400}
      zIndexRange={[5, 0]}
    >
      <div ref={wrap} className="ds-screen">
        <aside className="ds-nav">
          <button type="button" className="ds-brand" onClick={() => go(0)}>
            N2S
          </button>
          <p className="wd-mono ds-label">Work</p>
          <ol>
            {STOPS.map((s, i) =>
              s.kind === "project" ? (
                <li key={s.key}>
                  <button type="button" aria-current={i === index ? "page" : undefined} onClick={() => go(i)}>
                    <span className="wd-mono">{pad(s.n)}</span> {s.label}
                  </button>
                </li>
              ) : null,
            )}
          </ol>
          <ol className="ds-nav-end">
            {STOPS.map((s, i) =>
              s.kind === "about" || s.kind === "contact" ? (
                <li key={s.key}>
                  <button type="button" aria-current={i === index ? "page" : undefined} onClick={() => go(i)}>
                    {s.label}
                  </button>
                </li>
              ) : null,
            )}
          </ol>
        </aside>
        <main className="ds-main" data-kind={shown.kind}>
          <div className="ds-copy">
            <StopCopy key={shown.key} stop={shown} leaving={leaving} />
          </div>
          <div className="ds-mini" data-off={shown.kind === "project" && !leaving ? undefined : ""}>
            <div className="wd-mini">
              <SignatureStage projects={PROJECTS} index={mini} />
            </div>
          </div>
        </main>
      </div>
    </Html>
  );
}

export default function DeskScene({ rig, tier, index, onReady, go }: SceneProps) {
  useMemo(() => RectAreaLightUniformsLib.init(), []);
  const low = tier === "low";
  return (
    <Canvas
      dpr={DPR[tier]}
      shadows={tier === "high" ? "soft" : false}
      gl={{ antialias: true, powerPreference: "high-performance" }}
      camera={{ fov: FOV, near: 0.02, far: 30, position: WIDE.pos.toArray() }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.1;
      }}
    >
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 2.6, 7]} />
      <Rigged rig={rig} low={low} />
      <Suspense fallback={null}>
        <Environment resolution={64} frames={1} environmentIntensity={0.28}>
          <Lightformer form="rect" intensity={1.4} color="#ffd6a8" position={[-1.2, 1.6, 0.6]} rotation-y={Math.PI / 2} scale={[1, 1, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#b9c8ff" position={[0, 1.2, 1.8]} scale={[2.5, 1.2, 1]} />
        </Environment>
        <Lights rig={rig} tier={tier} />
        <Props tier={tier} />
        <Glass rig={rig} tier={tier} index={index} />
        {!low && <Site rig={rig} index={index} go={go} />}
        <Warm onReady={onReady} />
      </Suspense>
      <Post tier={tier} intensity={0.6} />
    </Canvas>
  );
}

useGLTF.preload("/models/worlds/lamp/desk_lamp_arm_01.gltf");
useGLTF.preload("/models/worlds/plant/potted_plant_04.gltf");
