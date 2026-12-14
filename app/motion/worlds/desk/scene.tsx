"use client";

import { Environment, Lightformer } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Bloom, DepthOfField, EffectComposer } from "@react-three/postprocessing";
import type { DepthOfFieldEffect } from "postprocessing";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { DPR } from "../_kit/quality";
import { clamp01, smooth, stepRig, type Rig } from "../_kit/rig";
import type { SceneProps, SceneTier } from "../_kit/shell";
import { projectAt, useProjectTextures, Warm } from "../_kit/three";
import { LAMP, lampOn, SCREEN, screenOn } from "./place";
import { Dust, Keyboard, Monitor, Props, Room } from "./room";
import { Site } from "./site";
import "./desk.css";

/**
 * D — Night Studio Desk. A dark room at night: a walnut desk under a warm
 * arm lamp, a monitor, a keyboard, a notebook, a mug, a plant, the city
 * through the blinds. The intro holds the dark, the lamp clicks on, the
 * screen powers on, and the camera dollies in and pushes into the monitor,
 * where the site lives as real DOM. Step back (Esc, or scrolling back from
 * the first place) pulls out to the room, with the monitor in focus.
 * The lamp and the screen are the only real lights; the lamp's shadow is
 * drawn once and kept (baked), contact shadows are drawn once too.
 */
export const ACCENT = "#e7a35a";
const BG = "#060607";
const FOV = 34;
const ROOM = { pos: new THREE.Vector3(1.05, 1.32, 1.32), look: new THREE.Vector3(-0.08, 0.98, -0.16) };
const WIDE = { pos: new THREE.Vector3(1.95, 1.72, 2.7), look: new THREE.Vector3(-0.15, 0.98, -0.2) };
const DOLLY = { pos: new THREE.Vector3(1.4, 1.48, 1.85), look: new THREE.Vector3(-0.1, 0.98, -0.18) };

function screenPose(aspect: number, low: boolean) {
  const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const fit = Math.max(SCREEN.h / 2 / t, SCREEN.w / 2 / aspect / t);
  const dist = fit * (low ? 1.05 : 1.035);
  // On a phone the screen sits in the upper half, over the copy.
  const drop = low ? Math.max(0, dist * t - SCREEN.h / 2) * 0.62 : 0;
  return {
    fit,
    pos: new THREE.Vector3(SCREEN.x, SCREEN.y - drop, SCREEN.z + dist),
    look: new THREE.Vector3(SCREEN.x, SCREEN.y - drop, SCREEN.z),
  };
}
type Shot = ReturnType<typeof screenPose>;

/** How much of the room the camera is in: 1 wide or pulled back, 0 at the screen. */
const pushOf = (rig: Rig) => smooth(0.55, 1, rig.intro);
export const roomness = (rig: Rig) => Math.max(1 - pushOf(rig), rig.o);

const pos = new THREE.Vector3();
const look = new THREE.Vector3();
const a = new THREE.Vector3();
const b = new THREE.Vector3();
/** Pointer drift, eased, so the room never jumps with the mouse. */
const drift = { x: 0, y: 0 };

/**
 * `?introAt=0…1` holds the intro at that point (for screenshots: software
 * GL is too slow to catch intro frames by the clock). Lab route only.
 */
function heldIntro() {
  const v = Number(new URLSearchParams(location.search).get("introAt"));
  return Number.isFinite(v) && v > 0 && v < 1 ? v : -1;
}
function hold(rig: Rig, at: number) {
  if (at >= 0 && rig.introT0 >= 0) rig.intro = at;
}

/** Camera for this frame: wide → dolly → screen in the intro, screen ↔ room after. */
function drive(camera: THREE.Camera, rig: Rig, shot: Shot, now: number, dt: number, held: number) {
  stepRig(rig);
  hold(rig, held);
  // Intro: a slow dolly from the doorway toward the desk, then the push in.
  const d = smooth(0, 0.62, rig.intro);
  pos.lerpVectors(WIDE.pos, DOLLY.pos, d);
  look.lerpVectors(WIDE.look, DOLLY.look, d);
  const push = pushOf(rig);
  pos.lerp(shot.pos, push);
  look.lerp(shot.look, push);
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
    // A held breath in the room, almost still at the screen; the mouse
    // leans the view a little, only in the room.
    const room = Math.max(1 - push, o);
    const k = 1 - Math.exp(-dt * 2.2);
    drift.x += (rig.px * room - drift.x) * k;
    drift.y += (rig.py * room - drift.y) * k;
    const amp = 0.003 + 0.016 * room;
    pos.x += Math.sin(now * 0.19) * amp + drift.x * 0.07;
    pos.y += Math.sin(now * 0.13) * amp * 0.6 - drift.y * 0.035;
    look.x += drift.x * 0.015;
  }
  camera.position.copy(pos);
  camera.lookAt(look);
}

function Rigged({ rig, shot }: { rig: Rig; shot: Shot }) {
  const { camera } = useThree();
  const held = useMemo(() => heldIntro(), []);
  useFrame((s, dt) => drive(camera, rig, shot, s.clock.elapsedTime, Math.min(dt, 0.1), held));
  return null;
}

/** Draw the shadow map a couple of times while things settle, then stop. */
function bakeShadows(gl: THREE.WebGLRenderer) {
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const t = setTimeout(() => (gl.shadowMap.needsUpdate = true), 900);
  return () => clearTimeout(t);
}

function setLights(spot: THREE.SpotLight | null, bulb: THREE.PointLight | null, screen: THREE.RectAreaLight | null, intro: number) {
  const lamp = lampOn(intro);
  if (spot) spot.intensity = 4.4 * lamp;
  if (bulb) bulb.intensity = 0.3 * lamp;
  if (screen) screen.intensity = 2.6 * screenOn(intro);
}

/** Lamp light and screen light, both driven by the intro. */
function Lights({ rig, tier }: { rig: Rig; tier: SceneTier }) {
  const spot = useRef<THREE.SpotLight>(null);
  const screen = useRef<THREE.RectAreaLight>(null);
  const bulb = useRef<THREE.PointLight>(null);
  const { gl } = useThree();
  const target = useMemo(() => {
    const o = new THREE.Object3D();
    o.position.set(...LAMP.target);
    return o;
  }, []);
  // The shadow is drawn while the lamp comes on, then kept: baked.
  useEffect(() => bakeShadows(gl), [gl]);
  useFrame(() => setLights(spot.current, bulb.current, screen.current, rig.intro));
  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={spot}
        position={LAMP.head}
        target={target}
        color="#ffbf7a"
        angle={0.78}
        penumbra={1}
        decay={2}
        distance={4}
        intensity={0}
        castShadow={tier === "high"}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0004}
        shadow-radius={8}
      />
      <pointLight ref={bulb} position={[LAMP.head[0], LAMP.head[1] + 0.04, LAMP.head[2]]} color="#ffb46a" intensity={0} distance={1.4} decay={2} />
      {/* The screen lights the desk and the keyboard in front of it. */}
      <rectAreaLight
        ref={screen}
        position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.01]}
        rotation-y={Math.PI}
        width={SCREEN.w}
        height={SCREEN.h}
        color="#d4defa"
        intensity={0}
      />
      {/* Night from the window, cold and faint. */}
      <directionalLight position={[-3, 2.6, 1.2]} intensity={0.2} color="#7f93c4" />
    </>
  );
}

function tintGlass(m: THREE.MeshBasicMaterial | null, on: number, lit: boolean) {
  if (m) m.color.setScalar(on * (lit ? 1.0 : 0.16));
}

/** The panel's own glow, under the DOM (and what the phone tier shows). */
function Glass({ rig, tier, index }: { rig: Rig; tier: SceneTier; index: number }) {
  const tex = useProjectTextures(ACCENT);
  const mat = useRef<THREE.MeshBasicMaterial>(null);
  const k = projectAt(index);
  useFrame(() => tintGlass(mat.current, screenOn(rig.intro), tier === "low" && k >= 0));
  return (
    <mesh position={[SCREEN.x, SCREEN.y, SCREEN.z]}>
      <planeGeometry args={[SCREEN.w, SCREEN.h]} />
      {/* The phone tier shows the project's screenshot or name plate here;
          the map is always set there, so the program never has to change. */}
      <meshBasicMaterial ref={mat} color="black" toneMapped={false} map={tier === "low" ? tex[Math.max(0, k)] : null} />
    </mesh>
  );
}

function focusDof(e: DepthOfFieldEffect | null, room: number) {
  if (e) e.bokehScale = 3.2 * room;
}

/**
 * Post: bloom on what is brighter than white (bulb, glow); on desktop also
 * depth of field in the room, focused on the monitor, gone at the screen.
 */
function Post({ rig, tier }: { rig: Rig; tier: SceneTier }) {
  const dof = useRef<DepthOfFieldEffect>(null);
  useFrame(() => focusDof(dof.current, clamp01(roomness(rig))));
  if (tier === "low") return null;
  return tier === "high" ? (
    <EffectComposer multisampling={4} enableNormalPass={false}>
      <DepthOfField ref={dof} target={[SCREEN.x, SCREEN.y, SCREEN.z]} worldFocusRange={0.5} bokehScale={0} />
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.7} />
    </EffectComposer>
  ) : (
    <EffectComposer multisampling={0} enableNormalPass={false}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.6} radius={0.7} />
    </EffectComposer>
  );
}

function World({ rig, tier, index, onReady, go }: SceneProps) {
  const low = tier === "low";
  const size = useThree((s) => s.size);
  const shot = useMemo(() => screenPose(size.width / Math.max(1, size.height), low), [size.width, size.height, low]);
  return (
    <>
      <Rigged rig={rig} shot={shot} />
      <Suspense fallback={null}>
        <Environment resolution={64} frames={1} environmentIntensity={0.26}>
          <Lightformer form="rect" intensity={1.4} color="#ffd6a8" position={[-1.2, 1.6, 0.6]} rotation-y={Math.PI / 2} scale={[1, 1, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#b9c8ff" position={[0, 1.2, 1.8]} scale={[2.5, 1.2, 1]} />
        </Environment>
        <Lights rig={rig} tier={tier} />
        <Room tier={tier} />
        <Monitor tier={tier} />
        <Keyboard tier={tier} />
        <Props rig={rig} tier={tier} />
        {!low && <Dust rig={rig} />}
        <Glass rig={rig} tier={tier} index={index} />
        {!low && <Site rig={rig} index={index} go={go} fit={shot.fit} />}
        <Warm onReady={onReady} />
      </Suspense>
      <Post rig={rig} tier={tier} />
    </>
  );
}

export default function DeskScene(props: SceneProps) {
  useMemo(() => RectAreaLightUniformsLib.init(), []);
  const { tier } = props;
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
      <fog attach="fog" args={[BG, 2.8, 7.5]} />
      <World {...props} />
    </Canvas>
  );
}
