import * as THREE from "three";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import type { Theme } from "./sculpture-section";

/*
 * Textures and the particle material for the /motion sculpture (round 5).
 * Everything is generated here: no image files, nothing hotlinked.
 */

/** A studio cube: a soft vertical gradient with softbox strips (dark ones on
 *  light), drawn once per theme with the 2D canvas API. Refraction mapping
 *  feeds the glass; reflection mapping is PMREM'd for chrome/iridescent. */
export function studio(theme: Theme, mapping: THREE.CubeTextureMapping): THREE.CubeTexture {
  const size = 128;
  const faces = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const g = c.getContext("2d")!;
    const grad = g.createLinearGradient(0, 0, 0, size);
    if (theme === "dark") {
      grad.addColorStop(0, "#5a564f");
      grad.addColorStop(1, "#141311");
    } else {
      grad.addColorStop(0, "#fbf9f4");
      grad.addColorStop(1, "#b7b0a3");
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    if (i === 2) {
      // Top face: one big softbox.
      g.fillStyle = "#ffffff";
      g.fillRect(size * 0.2, size * 0.2, size * 0.6, size * 0.6);
    } else if (i !== 3) {
      // Side faces: two strips, offset per face so the streaks differ.
      g.fillStyle = "#fffdf8";
      g.fillRect(size * (0.12 + i * 0.09), 0, size * 0.08, size);
      g.fillStyle = theme === "dark" ? "#d8d2c6" : "#3a3833";
      g.fillRect(size * (0.62 - i * 0.05), 0, size * 0.05, size);
    }
    return c;
  });
  const t = new THREE.CubeTexture(faces);
  t.mapping = mapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** A pearl/ceramic matcap, 128 px: warm white with a soft key highlight, a
 *  faint rose body and a cool rim. A few KB of canvas, made once. */
export function pearlMatcap(): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  const body = g.createRadialGradient(s * 0.4, s * 0.34, s * 0.02, s * 0.5, s * 0.5, s * 0.5);
  body.addColorStop(0, "#ffffff");
  body.addColorStop(0.3, "#f3eee8");
  body.addColorStop(0.62, "#d9ccc6");
  body.addColorStop(0.86, "#a9b1bd");
  body.addColorStop(1, "#5f5d66");
  g.fillStyle = body;
  g.fillRect(0, 0, s, s);
  const spec = g.createRadialGradient(s * 0.36, s * 0.3, 0, s * 0.36, s * 0.3, s * 0.12);
  spec.addColorStop(0, "rgba(255,255,255,0.95)");
  spec.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = spec;
  g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export const PARTICLE_COUNT = 12000;

/** The shape's surface sampled into points, each with a scatter offset and a
 *  seed. Computed once per shape; the motion lives in the vertex shader. */
export function sampleParticles(mesh: THREE.BufferGeometry): THREE.BufferGeometry {
  const sampler = new MeshSurfaceSampler(new THREE.Mesh(mesh)).build();
  const pos = new Float32Array(PARTICLE_COUNT * 3);
  const dir = new Float32Array(PARTICLE_COUNT * 3);
  const seed = new Float32Array(PARTICLE_COUNT);
  const p = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    sampler.sample(p);
    p.toArray(pos, i * 3);
    // Outward from the centre, jittered, 1.2–3.6 units away.
    d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
      .multiplyScalar(0.8)
      .add(p.clone().normalize())
      .normalize()
      .multiplyScalar(1.2 + Math.random() * 2.4);
    d.toArray(dir, i * 3);
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  return g;
}

/** One uniform, uForm (0 scattered → 1 formed), drives every point. */
export function particleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uForm: { value: 1 },
      uAlpha: { value: 1 },
      uSize: { value: 0.022 },
      uScale: { value: 800 },
      uColor: { value: new THREE.Color("#ece6da") },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aDir;
      attribute float aSeed;
      uniform float uForm;
      uniform float uSize;
      uniform float uScale;
      void main() {
        // Staggered by seed so the shape gathers in waves, not all at once.
        float t = smoothstep(aSeed * 0.45, aSeed * 0.45 + 0.55, uForm);
        vec3 p = position + aDir * (1.0 - t);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uScale / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(uColor, smoothstep(0.5, 0.15, d) * uAlpha);
        #include <colorspace_fragment>
      }
    `,
  });
}

/** C1's film grain, drawn inside the WebGL scene: a full-screen triangle
 *  with static hash noise, drawn last. A DOM overlay (or even a background
 *  image) on the canvas box cost a ~170 ms main-thread task on first paint;
 *  this costs one tiny program, compiled in the warm-up. */
export function grainMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    // Drawn at the far plane with GreaterDepth: it lands only where the
    // object wrote depth, so the grain sits on the surface and the
    // transparent rest of the canvas stays clean (no grey box).
    depthTest: true,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    uniforms: { uStrength: { value: 0.2 } },
    vertexShader: /* glsl */ `
      void main() { gl_Position = vec4(position.xy, 0.9999, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uStrength;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        float n = hash(floor(gl_FragCoord.xy));
        gl_FragColor = vec4(vec3(n), uStrength * abs(n - 0.5) * 2.0);
      }
    `,
  });
}

/** One triangle that covers the whole clip space. */
export function fullScreenTriangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
}
