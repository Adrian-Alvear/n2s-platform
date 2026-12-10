"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import type { Media } from "./media";
import { useMediaTexture } from "./screen-surface";
import { type Clock, seg } from "./timeline";

/**
 * K16 "one film" (round 15, after Stefan Vitasovic and Haoqi): the stage is
 * one WebGL plane under one shared material: LED scanlines and grain that
 * unify every project. A new project "develops" from a photographic
 * negative to full colour (~0.8 s); Prev/Next carries the old picture away
 * and the new one in through a noise displacement with a slight vertex bend.
 * At rest the picture is an 8×8 Bayer dither that resolves to full colour on
 * hover (touch screens get full colour). The picture comes through
 * useMediaTexture, so a video plays here the day a project has one.
 */
export const FILM_END = 1.45;

const vert = /* glsl */ `
uniform float uBend;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  float x = uv.x * 2.0 - 1.0;
  p.z += uBend * (1.0 - x * x) * 0.32;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const frag = /* glsl */ `
uniform sampler2D uA;
uniform sampler2D uB;
uniform float uAspA, uAspB, uPlane, uMix, uDev, uHover, uSeed, uHasA, uHasB;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15; }
vec2 fit(vec2 uv, float a) {
  vec2 r = uv - 0.5;
  float s = a / uPlane;
  if (s > 1.0) r.y *= s; else r.x /= s;
  return r + 0.5;
}
vec3 pick(sampler2D t, vec2 uv) {
  float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
  return mix(vec3(0.004), texture2D(t, clamp(uv, 0.0, 1.0)).rgb, inside);
}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(0.5 * a) * 0.25 + bayer2(a); }
void main() {
  float n = fbm(vUv * vec2(3.0, 5.0) + uSeed);
  float m = uMix;
  vec2 offA = vec2((n - 0.5) * 0.4 * m, 0.0);
  vec2 offB = vec2((n - 0.5) * 0.4 * (1.0 - m), 0.0);
  float k = smoothstep(n - 0.12, n + 0.12, m * 1.24 - 0.12);
  vec3 a = pick(uA, fit(vUv + offA, uAspA)) * uHasA;
  vec3 b = pick(uB, fit(vUv + offB, uAspB)) * uHasB;
  // Work in display space for the negative and the dither.
  a = pow(a, vec3(1.0 / 2.2));
  b = pow(b, vec3(1.0 / 2.2));
  vec3 neg = (1.0 - b) * vec3(1.0, 0.72, 0.5);
  b = mix(neg * 0.8, b, uDev);
  vec3 c = mix(a, b, k);
  float th = bayer8(gl_FragCoord.xy * 0.5) - 0.5;
  vec3 d = floor(c * 5.0 + th + 0.5) / 5.0;
  c = mix(d, c, uHover);
  // The shared film: LED scanlines and a fine grain.
  c *= 0.9 + 0.1 * step(1.0, mod(gl_FragCoord.y, 3.0));
  c += (hash(gl_FragCoord.xy + uSeed * 91.0) - 0.5) * 0.05;
  gl_FragColor = vec4(pow(max(c, 0.0), vec3(2.2)), 1.0);
  #include <colorspace_fragment>
}`;

type U = Record<string, THREE.IUniform>;
function filmMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    toneMapped: false,
    uniforms: {
      uA: { value: null },
      uB: { value: null },
      uAspA: { value: 1 },
      uAspB: { value: 1 },
      uPlane: { value: 4 / 3 },
      uMix: { value: 1 },
      uDev: { value: 1 },
      uHover: { value: 0 },
      uSeed: { value: 0 },
      uHasA: { value: 0 },
      uHasB: { value: 0 },
      uBend: { value: 0 },
    },
  });
}
const aspectOf = (t: THREE.Texture | null) => {
  const img = t?.image as { width?: number; height?: number; videoWidth?: number; videoHeight?: number } | undefined;
  const w = img?.videoWidth || img?.width || 1;
  const h = img?.videoHeight || img?.height || 1;
  return w / h;
};
/** Old picture → A, new → B; first entry has no A. */
function swap(u: U, next: THREE.Texture | null, first: boolean, seed: number) {
  if (u.uB!.value === next) return;
  u.uA!.value = first ? null : u.uB!.value;
  u.uAspA!.value = u.uAspB!.value;
  u.uHasA!.value = first || !u.uB!.value ? 0 : 1;
  u.uB!.value = next;
  u.uAspB!.value = aspectOf(next);
  u.uHasB!.value = next ? 1 : 0;
  u.uSeed!.value = seed;
}
function drive(u: U, t: number, hasOld: boolean, plane: number, hover: number) {
  const m = hasOld ? seg(t, 0, 0.9) : 1;
  u.uMix!.value = m;
  u.uBend!.value = Math.sin(m * Math.PI) * 0.9;
  u.uDev!.value = seg(t, hasOld ? 0.55 : 0.1, hasOld ? 1.35 : 0.9);
  u.uPlane!.value = plane;
  u.uHover!.value = hover;
}
function place(mesh: THREE.Mesh | null, w: number, h: number) {
  mesh?.scale.set(w, h, 1);
}

export function Film({ media, still, clock }: { media: Media; still: THREE.Texture | null; clock: RefObject<Clock> }) {
  const { gl, invalidate } = useThree();
  const mat = useMemo(() => filmMaterial(), []);
  const plane = useRef<THREE.Mesh>(null);
  const tex = useMediaTexture(media, still);
  const first = useRef(true);
  const hover = useRef({ v: 0, to: 0 });

  // A new picture: the current one becomes the old one.
  useEffect(() => {
    swap(mat.uniforms, tex, first.current, (media.src.length % 17) * 0.61);
    if (tex) first.current = false;
    invalidate();
  }, [mat, tex, media, invalidate]);

  // Hover: dither → full colour in 0.4 s (instant with reduced motion;
  // always full colour on touch screens, which have no hover).
  useEffect(() => {
    const el = gl.domElement;
    const h = hover.current;
    if (matchMedia("(pointer: coarse)").matches) {
      h.v = h.to = 1;
      invalidate();
      return;
    }
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? (now - last) / 1000 : 0;
      last = now;
      const step = dt / 0.4;
      h.v = h.to > h.v ? Math.min(h.to, h.v + step) : Math.max(h.to, h.v - step);
      invalidate();
      if (h.v !== h.to) raf = requestAnimationFrame(tick);
    };
    const go = (to: number) => () => {
      h.to = to;
      cancelAnimationFrame(raf);
      if (reduced) {
        h.v = to;
        invalidate();
        return;
      }
      last = 0;
      raf = requestAnimationFrame(tick);
    };
    const on = go(1);
    const off = go(0);
    el.addEventListener("pointerenter", on);
    el.addEventListener("pointerleave", off);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", on);
      el.removeEventListener("pointerleave", off);
    };
  }, [gl, invalidate]);

  useFrame(({ camera, viewport, size }) => {
    camera.position.set(0, 0, 5);
    camera.lookAt(0, 0, 0);
    const vp = viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, 0), size);
    place(plane.current, vp.width, vp.height);
    drive(mat.uniforms, clock.current?.t ?? FILM_END, !!mat.uniforms.uHasA!.value, vp.width / vp.height, hover.current.v);
  });

  return (
    <mesh ref={plane} name="film" material={mat}>
      <planeGeometry args={[1, 1, 48, 1]} />
    </mesh>
  );
}
