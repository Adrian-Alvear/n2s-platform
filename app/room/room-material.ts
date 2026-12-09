import * as THREE from "three";

export { phaseName } from "./day-phase";

/**
 * The room's materials. One ShaderMaterial draws every baked surface: it
 * mixes the per-vertex light channels (room-geometry.ts) with a handful of
 * uniforms, so switching the lamp, changing the hour or hovering an object
 * is a uniform write and a single redraw — no lights, no shadows, no
 * recompiles. Two tiny additive materials fake the lamp's glow (a halo and
 * a light cone); no post-processing.
 */

export type Palette = {
  sky: THREE.Color;
  ground: THREE.Color;
  win: THREE.Color;
  pane: THREE.Color;
  clear: THREE.Color;
};

const pal = (
  sky: [string, number],
  ground: [string, number],
  win: [string, number],
  pane: string,
  clear: string,
): Palette => ({
  sky: new THREE.Color(sky[0]).multiplyScalar(sky[1]),
  ground: new THREE.Color(ground[0]).multiplyScalar(ground[1]),
  win: new THREE.Color(win[0]).multiplyScalar(win[1]),
  pane: new THREE.Color(pane),
  clear: new THREE.Color(clear),
});

export const PALETTES = {
  night: pal(["#9aa6c4", 0.5], ["#c9a46e", 0.12], ["#7f8fbf", 0.32], "#1a2235", "#0b0c10"),
  dawn: pal(["#f2cdb0", 0.4], ["#c9a46e", 0.08], ["#ffb889", 0.9], "#eaa77f", "#141110"),
  day: pal(["#ece8df", 0.68], ["#c9a46e", 0.1], ["#fff3df", 1.3], "#d6e3ea", "#16140f"),
  dusk: pal(["#d9a184", 0.42], ["#c9a46e", 0.07], ["#ff9d62", 0.85], "#b8684f", "#120f0d"),
  /** Day/night off: the v1 evening, a still window. */
  fixed: pal(["#ece8df", 0.42], ["#c9a46e", 0.08], ["#7f8fbf", 0.08], "#1a2235", "#0e0e0c"),
} as const;

/** Local hour → palette, blended between named keyframes. */
const KEYS: [number, keyof typeof PALETTES][] = [
  [0, "night"],
  [5, "night"],
  [6.5, "dawn"],
  [8.5, "day"],
  [16.5, "day"],
  [18.5, "dusk"],
  [20, "night"],
  [24, "night"],
];

export function paletteAt(hour: number, out: Palette = clonePalette(PALETTES.night)): Palette {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]![0] <= h) i++;
  const [h0, a] = KEYS[i]!;
  const [h1, b] = KEYS[i + 1]!;
  const t = THREE.MathUtils.smoothstep(h, h0, h1);
  for (const k of ["sky", "ground", "win", "pane", "clear"] as const) {
    out[k].copy(PALETTES[a][k]).lerp(PALETTES[b][k], t);
  }
  return out;
}

export const clonePalette = (p: Palette): Palette => ({
  sky: p.sky.clone(),
  ground: p.ground.clone(),
  win: p.win.clone(),
  pane: p.pane.clone(),
  clear: p.clear.clone(),
});

const LAMP = new THREE.Color("#f2cf96");

/** Write palette + switches into the room material's uniforms. */
export function applyLighting(
  m: THREE.ShaderMaterial,
  p: Palette,
  opts: { lampOn: boolean; mood: boolean },
) {
  const u = m.uniforms;
  const lift = opts.mood ? 1.4 : 1;
  (u.uSky!.value as THREE.Color).copy(p.sky).multiplyScalar(lift);
  (u.uGround!.value as THREE.Color).copy(p.ground).multiplyScalar(lift);
  (u.uWin!.value as THREE.Color).copy(p.win);
  (u.uPane!.value as THREE.Color).copy(p.pane);
  (u.uLamp!.value as THREE.Color).copy(LAMP).multiplyScalar(opts.mood ? 3.6 : 2.4);
  u.uLampOn!.value = opts.lampOn ? 1 : 0;
}

export function roomMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSky: { value: new THREE.Color() },
      uGround: { value: new THREE.Color() },
      uWin: { value: new THREE.Color() },
      uLamp: { value: new THREE.Color() },
      uGlow: { value: new THREE.Color("#dcdfe0").multiplyScalar(0.25) },
      uPane: { value: new THREE.Color() },
      uLampOn: { value: 1 },
      uHover: { value: -1 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 albedo;
      attribute vec3 aL1;
      attribute vec3 aL2;
      attribute float aId;
      varying vec3 vAlb;
      varying vec3 vL1;
      varying vec3 vL2;
      varying float vId;
      void main() {
        vAlb = albedo; vL1 = aL1; vL2 = aL2; vId = aId;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSky, uGround, uWin, uLamp, uGlow, uPane;
      uniform float uLampOn, uHover;
      varying vec3 vAlb;
      varying vec3 vL1;
      varying vec3 vL2;
      varying float vId;
      void main() {
        vec3 L = mix(uGround, uSky, vL1.x) + uWin * vL2.x + uLamp * (uLampOn * vL1.z) + uGlow * vL2.y;
        vec3 c = vAlb * L * vL1.y;
        float e = vL2.z;
        if (e > 0.0) c = mix(c, vAlb, e);
        else if (e < 0.0) c = mix(c, vAlb * 1.6, -e * uLampOn);
        if (abs(vId - 9.0) < 0.5) c = uPane;
        if (uHover >= 0.0 && abs(vId - uHover) < 0.5) c = c * 1.5 + vec3(0.03, 0.025, 0.018);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

const glowVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

/** A soft radial disc (the halo around the bulb, the pool on the desk). */
export function haloMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color("#ffd9a0") }, uOpacity: { value: 1 } },
    vertexShader: glowVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float r = length(vUv - 0.5) * 2.0;
        float a = pow(max(0.0, 1.0 - r), 2.4) * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

/** The light cone under the shade: brightest at the bulb, fading down. */
export function coneMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: new THREE.Color("#ffd9a0") }, uOpacity: { value: 1 } },
    vertexShader: glowVertex,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float a = pow(vUv.y, 1.8) * 0.16 * uOpacity;
        gl_FragColor = vec4(uColor * a, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}
