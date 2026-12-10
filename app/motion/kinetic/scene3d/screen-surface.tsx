"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { type RefObject, useEffect, useMemo } from "react";
import * as THREE from "three";
import { type Media, playVideo } from "./media";
import { type Clock, screenOn } from "./timeline";

/**
 * The shared screen for the round-14 scenes: shows an image or a video
 * (media={{ type, src, poster }}), powers on with a two-step flicker and a
 * top-to-bottom reveal wipe, and glows through a fake additive halo (no
 * post-processing pass). Unlit and not tone-mapped so the picture reads
 * true. The material persists; a new picture only swaps its map.
 */
const vert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const frag = /* glsl */ `
uniform sampler2D map;
uniform float uPower;
uniform float uReveal;
uniform float uHas;
varying vec2 vUv;
void main() {
  float y = 1.0 - vUv.y;
  float shown = step(y, uReveal);
  vec3 pic = texture2D(map, vUv).rgb * uHas;
  vec3 idle = vec3(0.018, 0.024, 0.03);
  float edge = exp(-pow((y - uReveal) * 70.0, 2.0)) * (1.0 - step(0.999, uReveal));
  vec3 col = mix(idle, pic, shown) * uPower + vec3(0.55, 0.8, 1.0) * edge * uPower * 0.9;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function screenMat() {
  return new THREE.ShaderMaterial({
    vertexShader: vert,
    fragmentShader: frag,
    toneMapped: false,
    uniforms: { map: { value: null }, uPower: { value: 0 }, uReveal: { value: 0 }, uHas: { value: 0 } },
  });
}
function setMap(m: THREE.ShaderMaterial, tex: THREE.Texture | null) {
  m.uniforms.map!.value = tex;
  m.uniforms.uHas!.value = tex ? 1 : 0;
}
function drive(m: THREE.ShaderMaterial, glow: THREE.MeshBasicMaterial, power: number, reveal: number, glowLevel: number) {
  m.uniforms.uPower!.value = power;
  m.uniforms.uReveal!.value = reveal;
  glow.opacity = power * glowLevel;
}

/** A soft rounded-rect halo, dark inside the screen, for additive blending. */
function haloTexture(w: number, h: number, pad: number) {
  const S = 256;
  const c = document.createElement("canvas");
  c.width = S;
  c.height = Math.max(32, Math.round((S * (h + 2 * pad)) / (w + 2 * pad)));
  const g = c.getContext("2d")!;
  const px = (pad / (w + 2 * pad)) * S;
  g.fillStyle = "#000";
  g.fillRect(0, 0, c.width, c.height);
  g.shadowColor = "#8fdcff";
  g.shadowBlur = px * 0.9;
  g.fillStyle = "#8fdcff";
  g.fillRect(px, px, c.width - 2 * px, c.height - 2 * px);
  g.shadowBlur = 0;
  g.fillStyle = "#000";
  g.fillRect(px, px, c.width - 2 * px, c.height - 2 * px);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowMat = () =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    // Additive colour, but alpha untouched: the canvas is transparent over
    // the page, and plain additive blending would darken it into a box.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    depthWrite: false,
    toneMapped: false,
  });

export function ScreenSurface({
  media,
  still,
  w,
  h,
  clock,
  on,
  glow = 0.5,
}: {
  media: Media;
  /** The already-loaded image (or poster), shown until a video can play. */
  still: THREE.Texture | null;
  w: number;
  h: number;
  clock: RefObject<Clock>;
  /** When (s) the screen powers on. */
  on: number;
  /** Halo strength at full power. */
  glow?: number;
}) {
  const invalidate = useThree((s) => s.invalidate);
  const mat = useMemo(() => screenMat(), []);
  const halo = useMemo(() => glowMat(), []);
  const pad = Math.min(w, h) * 0.14;
  const haloTex = useMemo(() => haloTexture(w, h, pad), [w, h, pad]);
  useMemo(() => bindHalo(halo, haloTex), [halo, haloTex]);

  // Show the still; for a video, swap to its texture once it can play.
  useEffect(() => {
    setMap(mat, still);
    invalidate();
    if (media.type !== "video") return;
    return playVideo(
      media,
      (t) => {
        setMap(mat, t);
        invalidate();
      },
      invalidate,
    );
  }, [mat, still, media, invalidate]);

  useFrame(() => {
    const { power, reveal } = screenOn(clock.current?.t ?? 0, on);
    drive(mat, halo, power, reveal, glow);
  });

  return (
    <group name="screen">
      <mesh name="screen-picture" material={mat}>
        <planeGeometry args={[w, h]} />
      </mesh>
      <mesh name="screen-glow" material={halo} position={[0, 0, 0.004]} renderOrder={2}>
        <planeGeometry args={[w + 2 * pad, h + 2 * pad]} />
      </mesh>
    </group>
  );
}
function bindHalo(m: THREE.MeshBasicMaterial, t: THREE.Texture) {
  m.map = t;
  m.needsUpdate = true;
}
