"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { formParams, rng, shapeInto } from "../lib/form";
import type { Theme } from "../lib/client";
import { formSphere, warmUp, watchVisible } from "../lib/three-kit";

/**
 * The machine's one canvas. Loaded only through next/dynamic by machine.tsx.
 *
 * Every particle's position is a pure function of one uniform, uP (scroll
 * position in station units: -1 hero, 0 Conversation … 4 Ship, 5 done),
 * computed in the vertex shader. So a frame costs one uniform write and a
 * draw; frameloop "demand" renders only when scroll (or the text) changes,
 * and nothing renders while the canvas is off screen. DPR capped at 1.5.
 * Programs (points, clay, gate, lanes) compile one per scroll pause before
 * the canvas fades in. Reduced motion: uP snaps to each station's finished
 * state, with no easing and no kick.
 */
const LANES = 4;
const PER_LANE = 1800;
const N = LANES * PER_LANE;
const SHIP_X = 6;
const GATE_X = 2;

const COLORS = {
  dark: { dots: "#ece6da", pass: "#c9a46e", clay: "#a29a8c", line: "#ece6da", key: 2.0 },
  light: { dots: "#2a2824", pass: "#8a6634", clay: "#d2cabb", line: "#141412", key: 2.4 },
} as const;

/** Scroll → uP, read from the hero and the five [data-station] sections:
 *  station k runs while the viewport's middle line crosses its section. */
function progress(track: HTMLElement): number {
  const mid = innerHeight * 0.5;
  const clamp = (v: number) => Math.min(1, Math.max(0, v));
  const hero = track.querySelector("[data-hero]")!.getBoundingClientRect();
  if (mid < hero.bottom) return -1 + clamp((mid - hero.top) / hero.height);
  const st = track.querySelectorAll("[data-station]");
  for (let k = 0; k < st.length; k++) {
    const r = st[k]!.getBoundingClientRect();
    if (mid < r.bottom) return k + clamp((mid - r.top) / r.height);
  }
  return st.length;
}

/** Camera x per key uP = -1 … 5: where the action sits at that moment
 *  (a station's action runs from uP = k to k + 1), eased between keys. */
const CAM_X = [-4.2, -4.2, -4.2, -2.4, 0.2, 2.4, SHIP_X];
function camX(p: number) {
  const i = Math.min(CAM_X.length - 2, Math.max(0, Math.floor(p + 1)));
  const t = THREE.MathUtils.smoothstep(p + 1 - i, 0, 1);
  return CAM_X[i]! + (CAM_X[i + 1]! - CAM_X[i]!) * t;
}

function pipelineMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uP: { value: -1 },
      uKick: { value: 0 },
      uAlpha: { value: 1 },
      uSize: { value: 0.03 },
      uScale: { value: 800 },
      uShip: { value: new THREE.Vector3(SHIP_X, 0, 0) },
      uColor: { value: new THREE.Color(COLORS.dark.dots) },
      uPass: { value: new THREE.Color(COLORS.dark.pass) },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aCloud;
      attribute float aLane;
      attribute float aSeed;
      attribute float aU;
      attribute vec3 aTarget;
      uniform float uP;
      uniform float uKick;
      uniform float uSize;
      uniform float uScale;
      uniform vec3 uShip;
      varying float vPass;

      float ease(float t) { t = clamp(t, 0.0, 1.0); return t * t * (3.0 - 2.0 * t); }
      // Local progress over [a, b], staggered per particle so groups travel
      // in waves rather than as rigid blocks.
      float seg(float a, float b) {
        float t = clamp((uP - a) / (b - a), 0.0, 1.0);
        return smoothstep(aSeed * 0.35, aSeed * 0.35 + 0.65, t);
      }
      // A stream: a bar along its lane, centred at cx.
      vec3 bar(float cx, float len, float th) {
        float y = (aLane - 1.5) * 0.85;
        return vec3(cx + (aU - 0.5) * len, y + aCloud.y * th, aCloud.z * th);
      }
      // Verify: each stream's centre crosses the gate (x = ${GATE_X.toFixed(1)}).
      // Stream 1 reaches it, is sent back once, then passes.
      float verifyX() {
        float j = aSeed * 0.03;
        if (abs(aLane - 1.0) < 0.5) {
          float v = clamp((uP - 3.0 - j) / 0.85, 0.0, 1.0);
          if (v < 0.35) return mix(0.0, 1.38, ease(v / 0.35));
          if (v < 0.55) return mix(1.38, 0.1, ease((v - 0.35) / 0.2));
          return mix(0.1, 3.6, ease((v - 0.55) / 0.45));
        }
        float start = 3.0 + (aLane < 0.5 ? 0.04 : (aLane < 2.5 ? 0.2 : 0.34));
        return mix(0.0, 3.6, ease((uP - start - j) / 0.42));
      }

      void main() {
        vec3 c0 = vec3(-4.2, 0.0, 0.0);
        vec3 scatter = c0 + aCloud * 3.2 + vec3(aU * 2.0 - 1.0, 0.0, 0.0);
        vec3 p0 = c0 + aCloud * 0.95;
        vec3 p;
        if (uP < 0.0) p = mix(scatter, p0, seg(-0.55, 0.0));
        else if (uP < 1.0) p = p0;
        else if (uP < 2.0) p = mix(p0, bar(-2.4, 1.8, 0.22), seg(1.0, 1.85));
        else if (uP < 3.0) p = mix(bar(-2.4, 1.8, 0.22), bar(0.0, 1.1, 0.06), seg(2.0, 2.85));
        else if (uP < 4.0) p = bar(verifyX(), 1.1, 0.06);
        else p = mix(bar(3.6, 1.1, 0.06), aTarget + uShip, seg(4.0, 4.45));
        p += aCloud * uKick;
        vPass = uP >= 4.0 ? 1.0 : (uP >= 3.0 ? step(${GATE_X.toFixed(1)}, p.x) : 0.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uPass;
      uniform float uAlpha;
      varying float vPass;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(mix(uColor, uPass, vPass), smoothstep(0.5, 0.15, d) * uAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** Per-frame writes, outside the component (three objects are mutable by
 *  design; React's immutability lint can't see that). */
function drive(
  m: { dots: THREE.ShaderMaterial; clay: THREE.MeshLambertMaterial; gate: THREE.MeshBasicMaterial; lanes: THREE.LineBasicMaterial },
  p: number,
  kick: number,
  scale: number,
) {
  const s = THREE.MathUtils.smoothstep;
  const u = m.dots.uniforms;
  u.uP!.value = p;
  u.uKick!.value = kick;
  u.uScale!.value = scale;
  const fade = s(p, 4.4, 4.7);
  u.uAlpha!.value = 1 - 0.92 * fade;
  m.clay.opacity = fade;
  m.gate.opacity = 0.8 * s(p, 2.4, 2.9) * (1 - s(p, 4.1, 4.5));
  m.lanes.opacity = 0.14 * s(p, 1.0, 1.6) * (1 - s(p, 4.0, 4.4));
  return fade;
}

function Scene({
  track,
  problem,
  theme,
  reduced,
  onReady,
}: {
  track: RefObject<HTMLDivElement | null>;
  problem: string;
  theme: Theme;
  reduced: boolean;
  onReady: () => void;
}) {
  const { gl, scene, camera, invalidate } = useThree();
  const sphere = useMemo(() => formSphere(), []);
  const tilt = useMemo(() => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.18, -0.5, 0.08)), []);

  // The particles: four lanes, each with a cloud offset, a place along its
  // stream, a seed, and a home on the shipped form's surface.
  const points = useMemo(() => {
    const r = rng(11);
    const cloud = new Float32Array(N * 3);
    const lane = new Float32Array(N);
    const seed = new Float32Array(N);
    const u = new Float32Array(N);
    const v = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      do v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1);
      while (v.lengthSq() > 1);
      v.toArray(cloud, i * 3);
      lane[i] = i % LANES;
      seed[i] = r();
      u[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(cloud, 3)); // unused by the shader; keeps three happy
    g.setAttribute("aCloud", new THREE.BufferAttribute(cloud, 3));
    g.setAttribute("aLane", new THREE.BufferAttribute(lane, 1));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    g.setAttribute("aU", new THREE.BufferAttribute(u, 1));
    g.setAttribute("aTarget", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(1, 0, 0), 12);
    return g;
  }, []);

  const lanesGeom = useMemo(() => {
    const a: number[] = [];
    for (let k = 0; k < LANES; k++) {
      const y = (k - 1.5) * 0.85;
      a.push(-3.4, y, 0, 3.9, y, 0);
    }
    return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
  }, []);
  const gateGeom = useMemo(() => new THREE.PlaneGeometry(0.018, 3.5), []);

  const mats = useMemo(
    () => ({
      dots: pipelineMaterial(),
      clay: new THREE.MeshLambertMaterial({ transparent: true, opacity: 0 }),
      gate: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0 }),
      lanes: new THREE.LineBasicMaterial({ transparent: true, opacity: 0 }),
    }),
    [],
  );

  useEffect(
    () => () => {
      sphere.geometry.dispose();
      points.dispose();
      lanesGeom.dispose();
      gateGeom.dispose();
      Object.values(mats).forEach((m) => m.dispose());
    },
    [sphere, points, lanesGeom, gateGeom, mats],
  );

  // Theme.
  const keyLight = useRef<THREE.DirectionalLight>(null);
  useEffect(() => {
    const c = COLORS[theme];
    (mats.dots.uniforms.uColor!.value as THREE.Color).set(c.dots);
    (mats.dots.uniforms.uPass!.value as THREE.Color).set(c.pass);
    mats.clay.color.set(c.clay);
    mats.gate.color.set(c.pass);
    mats.lanes.color.set(c.line);
    if (keyLight.current) keyLight.current.intensity = c.key;
    invalidate();
  }, [theme, mats, invalidate]);

  // The text → the shipped form (same function as /ideas/sculpt), and a
  // small kick to the cluster so typing visibly lands somewhere.
  const kick = useRef(0);
  const first = useRef(true);
  useEffect(() => {
    const pos = sphere.geometry.attributes.position as THREE.BufferAttribute;
    shapeInto(pos.array as Float32Array, sphere.dirs, formParams(problem));
    sphere.geometry.applyMatrix4(tilt);
    pos.needsUpdate = true;
    sphere.geometry.computeVertexNormals();
    const target = points.attributes.aTarget as THREE.BufferAttribute;
    const src = pos.array as Float32Array;
    const dst = target.array as Float32Array;
    for (let i = 0; i < N; i++) {
      const j = Math.floor((i * sphere.count) / N) * 3;
      dst[i * 3] = src[j]!;
      dst[i * 3 + 1] = src[j + 1]!;
      dst[i * 3 + 2] = src[j + 2]!;
    }
    target.needsUpdate = true;
    if (!first.current && !reduced) kick.current = 0.35;
    first.current = false;
    invalidate();
  }, [problem, sphere, points, tilt, reduced, invalidate]);

  // Scroll → target uP; easing runs in useFrame and stops when settled.
  const target = useRef(-1);
  const current = useRef(-1);
  useEffect(() => {
    const el = track.current;
    const host = gl.domElement.parentElement!;
    if (!el) return;
    const vis = watchVisible(host);
    const onScroll = () => {
      let p = progress(el);
      // Reduced motion: each station shows its finished state, statically.
      if (reduced) p = p < 0 ? 0 : Math.min(5, Math.floor(p) + 1);
      target.current = p;
      if (reduced) current.current = p;
      if (vis.visible()) invalidate();
    };
    onScroll();
    current.current = target.current;
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    return () => {
      vis.stop();
      removeEventListener("scroll", onScroll);
      removeEventListener("resize", onScroll);
    };
  }, [track, gl, reduced, invalidate]);

  // Warm-up: each program compiled alone, in its own scroll pause.
  const warmGroup = useRef<THREE.Group>(null);
  const live = useRef<THREE.Group>(null);
  const firstFrame = useRef(false);
  useEffect(() => {
    const wg = warmGroup.current;
    if (!wg) return;
    const [done, cancel] = warmUp(gl, wg, camera, scene);
    done.then((ok) => {
      if (!ok || !live.current) return;
      live.current.visible = true;
      firstFrame.current = true;
      invalidate();
    });
    return cancel;
  }, [gl, camera, scene, invalidate]);

  const clayMesh = useRef<THREE.Mesh>(null);
  useFrame((state, dt) => {
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(onReady);
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 7);
    current.current += (target.current - current.current) * k;
    if (Math.abs(target.current - current.current) < 1e-4) current.current = target.current;
    kick.current = kick.current < 0.002 ? 0 : kick.current * Math.exp(-Math.min(dt, 0.1) * 5);

    const p = current.current;
    const { width, height } = state.size;
    const aspect = width / height;
    const cam = state.camera as THREE.PerspectiveCamera;
    // Straight down -z: R3F aims its default camera at the origin on
    // creation, which would yaw it once it slides sideways.
    cam.rotation.set(0, 0, 0);
    cam.position.z = Math.min(22, 10 * Math.max(1, 0.95 / aspect));
    const visH = 2 * cam.position.z * Math.tan(THREE.MathUtils.degToRad(15));
    // Desktop: the scene leans right of the captions. Phone: it sits above them.
    cam.position.x = camX(p) - (aspect > 1 ? visH * aspect * 0.17 : 0);
    cam.position.y = aspect > 1 ? 0 : -visH * 0.2;

    const scale = (height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    const fade = drive(mats, p, kick.current, scale);
    if (clayMesh.current) clayMesh.current.visible = fade > 0.01;

    if (Math.abs(target.current - p) > 0 || kick.current > 0) invalidate();
  });

  return (
    <>
      <group ref={live} visible={false}>
        <points geometry={points} material={mats.dots} frustumCulled={false} />
        <lineSegments geometry={lanesGeom} material={mats.lanes} />
        <mesh geometry={gateGeom} material={mats.gate} position={[GATE_X, 0, 0]} />
        <mesh ref={clayMesh} geometry={sphere.geometry} material={mats.clay} position={[SHIP_X, 0, 0]} visible={false} />
      </group>
      {/* Warm-up only: one hidden object per program. */}
      <group ref={warmGroup}>
        <points geometry={points} material={mats.dots} visible={false} frustumCulled={false} />
        <mesh geometry={sphere.geometry} material={mats.clay} visible={false} />
        <mesh geometry={gateGeom} material={mats.gate} visible={false} />
        <lineSegments geometry={lanesGeom} material={mats.lanes} visible={false} />
      </group>
      <hemisphereLight args={["#ffffff", "#5e584e", 1.1]} />
      <directionalLight ref={keyLight} position={[3, 4, 5]} intensity={2.0} />
      <directionalLight position={[-4, -1, 2]} intensity={0.35} />
    </>
  );
}

export default function MachineCanvas(props: {
  track: RefObject<HTMLDivElement | null>;
  problem: string;
  theme: Theme;
  reduced: boolean;
  onReady: () => void;
}) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 30, position: [0, 0, 10] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Scene {...props} />
    </Canvas>
  );
}
