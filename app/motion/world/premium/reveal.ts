import * as THREE from "three";

/**
 * The intro reveal (premium demos). Two fronts travel out from an origin
 * across the floor plane: first a wireframe wave (accent lines, see
 * `edgeMaterial`), then the texture front, behind which the lit, textured
 * room exists. Ahead of the texture front, surfaces are black (they sink
 * into the fog). A thin warm band rides the texture front: the light sweep.
 *
 * `rise` adds a second, vertical front: the glass figure materialises from
 * the floor up.
 *
 * Materials are patched in onBeforeCompile; the uniforms are shared objects,
 * so one write animates every material. After the intro `radius` is parked
 * far away and the patch costs a few ALU ops.
 */
export type RevealUniforms = {
  uOrigin: { value: THREE.Vector3 };
  uRadius: { value: number };
  uWire: { value: number };
  uGlow: { value: number };
  uRise: { value: number };
  uAccent: { value: THREE.Color };
};

export const DONE = 1e4;

export function makeReveal(origin: THREE.Vector3, accent: string): RevealUniforms {
  return {
    uOrigin: { value: origin.clone() },
    uRadius: { value: DONE },
    uWire: { value: DONE },
    uGlow: { value: 0 },
    uRise: { value: DONE },
    uAccent: { value: new THREE.Color(accent) },
  };
}

const VERT_HEAD = /* glsl */ `
varying vec3 vRevealPos;
`;
const VERT_BODY = /* glsl */ `
{
  vec4 rp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  rp = instanceMatrix * rp;
  #endif
  vRevealPos = (modelMatrix * rp).xyz;
}
`;
const FRAG_HEAD = /* glsl */ `
varying vec3 vRevealPos;
uniform vec3 uOrigin;
uniform float uRadius;
uniform float uGlow;
uniform float uRise;
uniform vec3 uAccent;
`;
const FRAG_BODY = /* glsl */ `
{
  float d = length(vRevealPos.xz - uOrigin.xz);
  float shown = 1.0 - smoothstep(uRadius - 2.2, uRadius, d);
  shown *= 1.0 - smoothstep(uRise - 0.08, uRise, vRevealPos.y);
  float band = exp(-abs(d - uRadius) * 2.6) * uGlow;
  float riseBand = exp(-abs(vRevealPos.y - uRise) * 18.0) * step(vRevealPos.y, uRise + 0.2) * uGlow;
  gl_FragColor.rgb = gl_FragColor.rgb * shown + uAccent * (band * 0.55 + riseBand * 0.8);
}
`;

export function setReveal(u: RevealUniforms, wire: number, radius: number, glow: number) {
  u.uWire.value = wire;
  u.uRadius.value = radius;
  u.uGlow.value = glow;
}

/** Patch a material in place. Keeps any onBeforeCompile it already has. */
export function withReveal<M extends THREE.Material>(mat: M, u: RevealUniforms): M {
  const prev = mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile = (shader, renderer) => {
    prev(shader, renderer);
    Object.assign(shader.uniforms, u);
    shader.vertexShader = VERT_HEAD + shader.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>\n${VERT_BODY}`);
    shader.fragmentShader = FRAG_HEAD + shader.fragmentShader.replace("#include <dithering_fragment>", `#include <dithering_fragment>\n${FRAG_BODY}`);
  };
  const key = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${key()}|reveal`;
  mat.needsUpdate = true;
  return mat;
}

/**
 * Lines for the wireframe wave: visible between the wire front (ahead) and
 * the texture front (behind), brightest at the wire front.
 */
export function edgeMaterial(u: RevealUniforms) {
  return new THREE.ShaderMaterial({
    uniforms: { uOrigin: u.uOrigin, uRadius: u.uRadius, uWire: u.uWire, uAccent: u.uAccent },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vP;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vP = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vP;
      uniform vec3 uOrigin;
      uniform float uRadius;
      uniform float uWire;
      uniform vec3 uAccent;
      void main() {
        float d = length(vP.xz - uOrigin.xz);
        float ahead = 1.0 - smoothstep(uWire - 0.6, uWire, d);
        float behind = smoothstep(uRadius - 2.4, uRadius - 0.2, d);
        float front = exp(-abs(d - uWire) * 1.6);
        float a = ahead * behind * (0.16 + front * 0.9);
        if (a < 0.003) discard;
        gl_FragColor = vec4(uAccent * a, 1.0);
      }`,
  });
}
