"use client";

import { RoundedBox } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Project } from "../../projects";
import { CLAY, fitInDisplay } from "./clay";
import { mediaFor, stillTexture } from "./media";
import { type Clock, fitDistance, mix, seg } from "./timeline";

/**
 * K17 "fog dive" (round 15, after Unseen Studio): every project floats as a
 * framed screen, one behind the other along Z, in soft fog the colour of
 * the page. Prev/Next dives the camera through the fog to the next screen,
 * which sharpens as it arrives (a mip-bias blur by distance from the focus:
 * a depth-of-field-like fade with no post-processing pass).
 */
export const FOG_END = 1.6;
const GAP = 5;
const DIVE = 1.35;

const slot = (i: number) => ({ x: i % 2 ? 0.5 : -0.5, y: i % 3 === 1 ? 0.18 : -0.08, z: -i * GAP });

const vert = /* glsl */ `
#include <fog_pars_vertex>
varying vec2 vUv;
void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const frag = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D map;
uniform float uBlur;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(map, vUv, uBlur * 5.0).rgb;
  gl_FragColor = vec4(c * (1.0 - uBlur * 0.35), 1.0);
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
function pictureMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    fog: true,
    toneMapped: false,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: null }, uBlur: { value: 0 } }]),
  });
}
function bind(m: THREE.ShaderMaterial, tex: THREE.Texture) {
  m.uniforms.map!.value = tex;
}

type Loaded = { tex: THREE.Texture; w: number; h: number };

/** All projects' pictures, uploaded one per task (no single long upload). */
function useAll(projects: Project[]) {
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const [all, setAll] = useState<(Loaded | null)[]>(() => projects.map(() => null));
  useEffect(() => {
    let dead = false;
    void (async () => {
      for (const [i, p] of projects.entries()) {
        const m = mediaFor(p);
        const tex = await stillTexture(m);
        if (dead) return;
        if (!tex) continue;
        gl.initTexture(tex);
        const fit = fitInDisplay(m.width / m.height);
        setAll((prev) => prev.map((x, k) => (k === i ? { tex, ...fit } : x)));
        invalidate();
        await new Promise((r) => setTimeout(r, 0));
      }
    })();
    return () => {
      dead = true;
    };
  }, [projects, gl, invalidate]);
  return all;
}

function Screen({ i, item, focusZ }: { i: number; item: Loaded; focusZ: RefObject<number> }) {
  const mat = useMemo(() => pictureMaterial(), []);
  useMemo(() => bind(mat, item.tex), [mat, item.tex]);
  const s = slot(i);
  useFrame(() => {
    blur(mat, Math.abs((focusZ.current ?? 0) - s.z));
  });
  return (
    <group position={[s.x, s.y, s.z]} name={`screen-${i}`}>
      <RoundedBox args={[item.w + 0.09, item.h + 0.09, 0.05]} radius={0.02} smoothness={3} position={[0, 0, -0.03]} material={CLAY.shellDark} />
      <mesh material={mat}>
        <planeGeometry args={[item.w, item.h]} />
      </mesh>
    </group>
  );
}
function blur(m: THREE.ShaderMaterial, dist: number) {
  m.uniforms.uBlur!.value = seg(dist, 0.25, GAP * 0.8);
}

function setFog(scene: THREE.Scene, fog: THREE.Fog | null) {
  scene.fog = fog;
}

const pos = new THREE.Vector3();
function fly(
  cam: THREE.PerspectiveCamera,
  aspect: number,
  from: number,
  to: number,
  t: number,
  focusZ: { current: number },
) {
  const d = fitDistance(30, aspect, 1.6 + 0.35, 1.0 + 0.35, 1.08);
  const a = slot(from);
  const b = slot(to);
  const k = seg(t, 0, DIVE);
  // Through the fog: the move is quick in the middle and the lens widens a
  // little while travelling, then settles.
  pos.set(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k));
  focusZ.current = pos.z;
  cam.fov = 30 + 9 * Math.sin(k * Math.PI);
  cam.updateProjectionMatrix();
  cam.position.set(pos.x, pos.y, pos.z + d);
  cam.lookAt(pos.x, pos.y, pos.z);
}

export function Fog({ projects, index, clock }: { projects: Project[]; index: number; clock: RefObject<Clock> }) {
  const scene = useThree((s) => s.scene);
  const all = useAll(projects);
  const route = useRef({ from: index - 1, to: index });
  const focusZ = useRef(0);

  useEffect(() => {
    const r = route.current;
    if (r.to !== index) {
      r.from = r.to;
      r.to = index;
    }
  }, [index]);

  // Fog the colour of the page, so far screens dissolve into it.
  useEffect(() => {
    const bench = document.querySelector(".mo-bench");
    const css = bench ? getComputedStyle(bench).getPropertyValue("--background").trim() : "";
    const d = fitDistance(30, 4 / 3, 1.95, 1.35, 1.08);
    setFog(scene, new THREE.Fog(new THREE.Color(css || "#0e0e0c"), d + 0.4, d + GAP * 2.2));
    return () => setFog(scene, null);
  }, [scene]);

  useFrame(({ camera, size }) => {
    const r = route.current;
    fly(camera as THREE.PerspectiveCamera, size.width / Math.max(1, size.height), r.from, r.to, clock.current?.t ?? FOG_END, focusZ);
  });

  return (
    <group name="fog-dive">
      {all.map((item, i) => (item ? <Screen key={i} i={i} item={item} focusZ={focusZ} /> : null))}
    </group>
  );
}
