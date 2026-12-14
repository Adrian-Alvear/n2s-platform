"use client";

import { Html, MeshReflectorMaterial } from "@react-three/drei";
import { useFrame, useLoader, useThree } from "@react-three/fiber";
import { Bloom, ChromaticAberration, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { type ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Signature } from "../../kinetic/signature";
import type { Project } from "../../projects";
import type { TierSettings } from "./quality";
import { R, advanceIntro, easeInOut, makeRail, seg, stepRail, type Pose } from "./rail";
import { DONE, edgeMaterial, setReveal, withReveal, type RevealUniforms } from "./reveal";

/**
 * Shared pieces of the premium demos. One accent (the site's sungold) on
 * near-black; concrete from Poly Haven (CC0); light comes from the screens,
 * a few slits and the environment map, not from many live lights.
 */
export const ACCENT = "#f0d9a8";
export const VOID = "#05060a";
export const FOG = "#07080c";
const BASE = "/models/guide/gallery";

/* ------------------------------------------------------------------ */
/* Concrete                                                            */
/* ------------------------------------------------------------------ */

function prepMaps(maps: THREE.Texture[], repeat: number) {
  maps.forEach((t, i) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat, repeat);
    t.anisotropy = 4;
    if (i === 0) t.colorSpace = THREE.SRGBColorSpace;
  });
  return maps;
}

export function useConcrete(reveal: RevealUniforms) {
  const wall = useLoader(THREE.TextureLoader, [`${BASE}/wall_diff.webp`, `${BASE}/wall_nor.webp`, `${BASE}/wall_rough.webp`]);
  return useMemo(() => {
    const [map, normalMap, roughnessMap] = prepMaps(wall, 1);
    const mk = (color: string, normalScale: number) =>
      withReveal(
        new THREE.MeshStandardMaterial({ map, normalMap, roughnessMap, color, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(normalScale, normalScale), envMapIntensity: 0.6 }),
        reveal,
      );
    return { wall: mk("#767c86", 0.9), dark: mk("#3c4048", 0.7), slab: mk("#8d929b", 1) };
  }, [wall, reveal]);
}

/** A box whose UVs tile the texture every `tile` metres on every face. */
export function boxGeo(w: number, h: number, d: number, tile = 2.4) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  // Face order: +x, -x, +y, -y, +z, -z; four vertices each.
  const dims: [number, number][] = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f];
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, (uv.getX(i) * su) / tile, (uv.getY(i) * sv) / tile);
    }
  }
  return g;
}

/* ------------------------------------------------------------------ */
/* Wet floor                                                           */
/* ------------------------------------------------------------------ */

export function Floor({ w, d, center, tier, reveal }: { w: number; d: number; center: [number, number, number]; tier: TierSettings; reveal: RevealUniforms }) {
  const maps = useLoader(THREE.TextureLoader, [`${BASE}/floor_diff.webp`, `${BASE}/floor_nor.webp`, `${BASE}/floor_rough.webp`]);
  const [map, normalMap, roughnessMap] = useMemo(() => prepMaps(maps, Math.max(w, d) / 5), [maps, w, d]);
  const patched = useRef<THREE.Material | null>(null);
  return (
    <mesh rotation-x={-Math.PI / 2} position={center} layers={2}>
      <planeGeometry args={[w, d]} />
      <MeshReflectorMaterial
        ref={(m: THREE.Material | null) => {
          if (m && patched.current !== m) {
            patched.current = m;
            withReveal(m, reveal);
          }
        }}
        resolution={tier.reflection}
        blur={[260, 90]}
        mixBlur={0.9}
        mixStrength={5.5}
        mixContrast={1.2}
        mirror={0.9}
        depthScale={0.5}
        minDepthThreshold={0.5}
        maxDepthThreshold={1.3}
        color="#16181c"
        metalness={0.55}
        roughness={0.75}
        map={map}
        normalMap={normalMap}
        normalScale={new THREE.Vector2(0.35, 0.35)}
        roughnessMap={roughnessMap}
        envMapIntensity={0.4}
      />
    </mesh>
  );
}

/* ------------------------------------------------------------------ */
/* Atmosphere: dust, shafts, low mist, floor light pools              */
/* ------------------------------------------------------------------ */

export function Dust({ count, box, reduced }: { count: number; box: [number, number, number]; reduced: boolean }) {
  const camera = useThree((s) => s.camera);
  const dpr = useThree((s) => s.viewport.dpr);
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = rand(i * 4 + 1);
      pos[i * 3 + 1] = rand(i * 4 + 2);
      pos[i * 3 + 2] = rand(i * 4 + 3);
      seed[i] = rand(i * 4 + 4);
    }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uBox: { value: new THREE.Vector3(...box) }, uScale: { value: dpr }, uColor: { value: new THREE.Color("#d9d4c8") } },
      vertexShader: /* glsl */ `
        attribute float seed;
        uniform float uTime; uniform vec3 uCenter; uniform vec3 uBox; uniform float uScale;
        varying float vA;
        void main() {
          vec3 drift = vec3(sin(uTime * 0.05 + seed * 40.0) * 0.4, uTime * (0.012 + seed * 0.02), cos(uTime * 0.04 + seed * 30.0) * 0.4);
          vec3 p = position * uBox + drift;
          vec3 lo = uCenter - uBox * 0.5;
          p = lo + mod(p - lo, uBox);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = -mv.z;
          gl_Position = projectionMatrix * mv;
          gl_PointSize = (1.2 + seed * 2.2) * uScale * (6.0 / max(dist, 0.5));
          float edge = min(min(p.y - lo.y, lo.y + uBox.y - p.y), 1.0);
          vA = (0.25 + 0.75 * fract(seed * 13.7)) * (1.0 - smoothstep(5.0, 16.0, dist)) * smoothstep(0.3, 1.5, dist) * clamp(edge, 0.0, 1.0)
             * (0.6 + 0.4 * sin(uTime * (0.6 + seed) + seed * 50.0));
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, r) * vA * 0.5;
          if (a < 0.004) discard;
          gl_FragColor = vec4(uColor * a, 1.0);
        }`,
    });
    return { geo: g, mat: m };
    // The box and count are fixed for a mount; dpr only scales point size.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);
  useFrame((state) => {
    if (!reduced) setUniform(mat, "uTime", state.clock.elapsedTime);
    mat.uniforms.uCenter.value.set(camera.position.x, box[1] / 2, camera.position.z - box[2] * 0.38);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}

const shaftVert = /* glsl */ `
  varying vec3 vW; varying vec3 vN; varying float vH;
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vH = uv.y;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const shaftFrag = /* glsl */ `
  uniform vec3 uColor; uniform float uStrength; uniform float uTime; uniform float uRadius; uniform vec3 uOrigin;
  varying vec3 vW; varying vec3 vN; varying float vH;
  void main() {
    vec3 v = normalize(cameraPosition - vW);
    float facing = pow(abs(dot(vN, v)), 2.2);
    float fall = mix(0.35, 1.0, vH) * smoothstep(0.0, 0.25, vH);
    float flicker = 0.85 + 0.15 * sin(uTime * 0.7 + vW.y * 1.3 + vW.x);
    float dist = length(cameraPosition - vW);
    float fade = smoothstep(0.6, 2.4, dist) * (1.0 - smoothstep(14.0, 30.0, dist));
    float shown = 1.0 - smoothstep(uRadius - 2.0, uRadius, length(vW.xz - uOrigin.xz));
    float a = facing * fall * flicker * fade * uStrength * shown;
    gl_FragColor = vec4(uColor * a, 1.0);
  }`;

/** A light shaft from `top` down to `bottom`: an open cone, additive, soft at the silhouette. */
export function Shaft({ top, bottom, r0 = 0.22, r1 = 0.95, strength = 0.12, reveal, reduced }: { top: THREE.Vector3; bottom: THREE.Vector3; r0?: number; r1?: number; strength?: number; reveal: RevealUniforms; reduced: boolean }) {
  const { geo, mat, quat, mid } = useMemo(() => {
    const dir = new THREE.Vector3().subVectors(top, bottom);
    const len = dir.length();
    const g = new THREE.CylinderGeometry(r0, r1, len, 28, 1, true);
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color("#fff1d6") }, uStrength: { value: strength }, uTime: { value: 0 }, uRadius: reveal.uRadius, uOrigin: reveal.uOrigin },
      vertexShader: shaftVert,
      fragmentShader: shaftFrag,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return { geo: g, mat: m, quat: q, mid: new THREE.Vector3().addVectors(top, bottom).multiplyScalar(0.5) };
  }, [top, bottom, r0, r1, strength, reveal]);
  useFrame((s) => {
    if (!reduced) setUniform(mat, "uTime", s.clock.elapsedTime);
  });
  return <mesh geometry={geo} material={mat} position={mid} quaternion={quat} renderOrder={4} />;
}

/** A soft pool of light on the floor (baked-looking, no live light). */
export function Pool({ at, radius = 1.3, strength = 0.35, color = "#fff1d6", reveal }: { at: THREE.Vector3; radius?: number; strength?: number; color?: string; reveal: RevealUniforms }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) }, uStrength: { value: strength }, uRadius: reveal.uRadius, uOrigin: reveal.uOrigin },
        vertexShader: /* glsl */ `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `uniform vec3 uColor; uniform float uStrength; uniform float uRadius; uniform vec3 uOrigin; varying vec2 vUv; varying vec3 vW;
          void main(){ float r = length(vUv - 0.5) * 2.0; float a = pow(1.0 - smoothstep(0.0, 1.0, r), 2.0) * uStrength;
          a *= 1.0 - smoothstep(uRadius - 2.0, uRadius, length(vW.xz - uOrigin.xz)); gl_FragColor = vec4(uColor * a, 1.0); }`,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    [color, strength, reveal],
  );
  return (
    <mesh position={[at.x, 0.012, at.z]} rotation-x={-Math.PI / 2} material={mat} renderOrder={3}>
      <planeGeometry args={[radius * 2, radius * 2]} />
    </mesh>
  );
}

/** Low mist: a few large planes of slow noise near the floor. */
export function Mist({ center, size, reduced, reveal }: { center: [number, number, number]; size: [number, number]; reduced: boolean; reveal: RevealUniforms }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uTime: { value: 0 }, uRadius: reveal.uRadius, uOrigin: reveal.uOrigin, uColor: { value: new THREE.Color("#8f96a6") } },
        vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uRadius; uniform vec3 uOrigin; uniform vec3 uColor; varying vec3 vW;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
            return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
          float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * n(p); p *= 2.03; a *= 0.5; } return s; }
          void main(){
            vec2 p = vW.xz * 0.22 + vec2(uTime * 0.018, -uTime * 0.011);
            float m = fbm(p + fbm(p * 0.7 + uTime * 0.01));
            float dist = length(cameraPosition - vW);
            float a = smoothstep(0.38, 0.88, m) * 0.075 * smoothstep(1.0, 5.0, dist);
            a *= 1.0 - smoothstep(uRadius - 3.0, uRadius, length(vW.xz - uOrigin.xz));
            gl_FragColor = vec4(uColor, a);
          }`,
        transparent: true,
        depthWrite: false,
      }),
    [reveal],
  );
  useFrame((s) => {
    if (!reduced) setUniform(mat, "uTime", s.clock.elapsedTime);
  });
  return (
    <group>
      {[0.18, 0.55].map((y, i) => (
        <mesh key={y} position={[center[0] + i * 1.7, y, center[2]]} rotation-x={-Math.PI / 2} material={mat} renderOrder={6}>
          <planeGeometry args={size} />
        </mesh>
      ))}
    </group>
  );
}

/** Lines for the wireframe wave, built once from boxes in world space and a floor grid. */
export function Wireframe({ boxes, grid, reveal }: { boxes: THREE.Matrix4[][]; grid: { x: [number, number]; z: [number, number]; step: number }; reveal: RevealUniforms }) {
  const { geo, mat } = useMemo(() => {
    const out: number[] = [];
    const unit = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1));
    const p = unit.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (const set of boxes)
      for (const m of set)
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i).applyMatrix4(m);
          out.push(v.x, v.y, v.z);
        }
    for (let x = grid.x[0]; x <= grid.x[1] + 1e-6; x += grid.step) out.push(x, 0.01, grid.z[0], x, 0.01, grid.z[1]);
    for (let z = grid.z[1]; z <= grid.z[0] + 1e-6; z += grid.step) out.push(grid.x[0], 0.01, z, grid.x[1], 0.01, z);
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(out, 3));
    return { geo: g, mat: edgeMaterial(reveal) };
  }, [boxes, grid, reveal]);
  return <lineSegments geometry={geo} material={mat} frustumCulled={false} renderOrder={7} />;
}

/* ------------------------------------------------------------------ */
/* Project screens                                                     */
/* ------------------------------------------------------------------ */

let fontFamily = "";
function grotesk() {
  if (!fontFamily) {
    const el = document.querySelector(".mo-bench") ?? document.body;
    fontFamily = getComputedStyle(el).getPropertyValue("--mo-grotesk").trim() || "system-ui, sans-serif";
  }
  return fontFamily;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number) {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export function setUniform(m: THREE.ShaderMaterial, name: string, v: number) {
  m.uniforms[name].value = v;
}

/** Deterministic noise in [0,1) (render must stay pure: no Math.random). */
export function rand(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function markDirty(t: THREE.Texture) {
  t.needsUpdate = true;
}

/**
 * The face of a screen at rest: the project's real screenshot when it has
 * one, else its title and summary from lib/work-data.ts set in the one
 * typeface. 4:3, cover-fitted.
 */
export function useScreenTexture(project: Project) {
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 768;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  useEffect(() => {
    let live = true;
    const c = tex.image as HTMLCanvasElement;
    const ctx = c.getContext("2d")!;
    const card = async () => {
      const fam = grotesk();
      await Promise.all([document.fonts.load(`600 64px ${fam}`), document.fonts.load(`400 30px ${fam}`)]).catch(() => undefined);
      if (!live) return;
      const g = ctx.createLinearGradient(0, 0, 0, c.height);
      g.addColorStop(0, "#14161c");
      g.addColorStop(1, "#0a0b0f");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#f4f2ec";
      ctx.font = `600 76px ${fam}`;
      ctx.textBaseline = "alphabetic";
      ctx.fillText(project.title, 72, 330);
      ctx.fillStyle = "rgba(244,242,236,0.62)";
      ctx.font = `400 34px ${fam}`;
      wrap(ctx, project.summary, c.width - 144)
        .slice(0, 4)
        .forEach((l, i) => ctx.fillText(l, 72, 410 + i * 48));
      ctx.fillStyle = ACCENT;
      ctx.fillRect(72, 230, 56, 4);
      markDirty(tex);
    };
    if (project.shot) {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        if (!live) return;
        const s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight);
        const w = img.naturalWidth * s;
        const h = img.naturalHeight * s;
        ctx.fillStyle = "#0a0b0f";
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, (c.width - w) / 2, 0, w, h);
        markDirty(tex);
      };
      img.onerror = () => void card();
      img.src = project.shot.src;
    } else void card();
    return () => {
      live = false;
    };
  }, [tex, project]);
  return tex;
}

/**
 * A lit screen. Emissive above 1.0 so bloom catches it (and only it); dims
 * when it is not the one you are at. The live K15 miniature sits on it as
 * DOM while you are resting there (tier permitting).
 */
export function Screen({ project, width = 1.6, active, live, reveal, glow }: { project: Project; width?: number; active: boolean; live: boolean; reveal: RevealUniforms; glow: (v: number) => void }) {
  const tex = useScreenTexture(project);
  const h = width * 0.75;
  const mat = useMemo(() => withReveal(new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, color: new THREE.Color(0.55, 0.55, 0.55) }), reveal), [tex, reveal]);
  const frame = useMemo(() => withReveal(new THREE.MeshStandardMaterial({ color: "#0c0d10", metalness: 0.85, roughness: 0.32, envMapIntensity: 0.8 }), reveal), [reveal]);
  const level = useRef(0.55);
  useFrame((_, dt) => {
    const goal = active ? 1.12 : 0.42;
    // Exits faster than entrances: dim quickly, brighten slowly.
    const rate = goal > level.current ? 1.6 : 4.5;
    level.current += (goal - level.current) * (1 - Math.exp(-dt * (R.reduced ? 60 : rate)));
    mat.color.setScalar(level.current);
    if (active) glow(level.current);
  });
  return (
    <group>
      <mesh material={frame} position={[0, 0, -0.035]}>
        <boxGeometry args={[width + 0.06, h + 0.06, 0.05]} />
      </mesh>
      <mesh material={mat}>
        <planeGeometry args={[width, h]} />
      </mesh>
      {live && (
        <Html transform distanceFactor={width / 1.28} position={[0, 0, 0.004]} zIndexRange={[20, 0]} pointerEvents="none" className="pm-mini-wrap">
          <MiniFade>
            <Signature key={project.slug} project={project} />
          </MiniFade>
        </Html>
      )}
    </group>
  );
}

/** Mounts hidden, fades in after two frames (so the transition runs). */
function MiniFade({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let b = 0;
    const a = requestAnimationFrame(() => {
      b = requestAnimationFrame(() => ref.current?.setAttribute("data-in", ""));
    });
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, []);
  return (
    <div ref={ref} className="wd-mini wd-mini--screen pm-mini">
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Camera on the rail; intro clock; ticker; warm-up; post             */
/* ------------------------------------------------------------------ */

function setupCamera(camera: THREE.PerspectiveCamera, fov: number) {
  camera.fov = fov;
  camera.near = 0.08;
  camera.far = 90;
  camera.updateProjectionMatrix();
  camera.layers.enable(2);
}

export const INTRO = { wire: [0.2, 2.6] as const, tex: [1.0, 4.0] as const, cam: 4.4, end: 4.6, reach: 75 };

/** Drives the intro uniforms; everything else reads R.introT. */
export function IntroClock({ reveal, onDone }: { reveal: RevealUniforms; onDone: () => void }) {
  const done = useRef(false);
  useFrame((_, dt) => {
    if (!R.ready || done.current) return;
    const t = advanceIntro(dt, INTRO.end);
    const w = easeInOut(seg(t, ...INTRO.wire));
    const x = easeInOut(seg(t, ...INTRO.tex));
    const end = t >= INTRO.end;
    setReveal(reveal, end ? DONE : w * INTRO.reach, end ? DONE : x * INTRO.reach, end ? 0 : 1 - seg(t, 3.2, 4.4));
    if (end) {
      done.current = true;
      onDone();
    }
  });
  return null;
}

/**
 * The camera: on the rail, softly. During the intro it dollies from
 * `from` into the first pose. A slight breathing sway and pointer parallax
 * (both off with reduced motion).
 */
export function CameraRail({ poses, from, maxSpeed, fov = 42 }: { poses: Pose[]; from: Pose; maxSpeed: number; fov?: number }) {
  const rail = useMemo(() => makeRail(poses), [poses]);
  const tmp = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), look2: new THREE.Vector3(), ptr: new THREE.Vector2() }), []);
  const setup = useRef(false);
  useFrame((state, dt) => {
    const camera = state.camera as THREE.PerspectiveCamera;
    if (!setup.current) {
      setup.current = true;
      setupCamera(camera, fov);
    }
    const d = Math.min(dt, 1 / 20);
    if (!R.intro) stepRail(d, maxSpeed);
    const aspect = state.size.width / Math.max(1, state.size.height);
    rail.at(R.p, tmp.pos, tmp.look, THREE.MathUtils.clamp((1.1 - aspect) / 0.5, 0, 1));
    if (R.intro && R.ready) {
      const k = easeInOut(seg(R.introT, 0, INTRO.cam));
      tmp.pos.lerpVectors(from.pos, tmp.pos, k);
      tmp.look2.lerpVectors(from.look, tmp.look, k);
      tmp.look.copy(tmp.look2);
    } else if (R.intro) {
      tmp.pos.copy(from.pos);
      tmp.look.copy(from.look);
    }
    if (!R.reduced) {
      const t = state.clock.elapsedTime;
      tmp.ptr.lerp(state.pointer, 1 - Math.exp(-d * 1.5));
      tmp.pos.add(tmp.look2.set(Math.sin(t * 0.21) * 0.03 + tmp.ptr.x * 0.12, Math.sin(t * 0.17) * 0.02 + tmp.ptr.y * 0.06, 0));
    }
    camera.position.copy(tmp.pos);
    camera.lookAt(tmp.look);
  });
  return null;
}

/** Demand frameloop, fed at full rate while anything moves or there was input in the last 30 s; 15 fps ambient after. */
export function Ticker() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    let n = 0;
    const tick = () => {
      n++;
      const busy = R.intro || Math.abs(R.v) > 1e-3 || performance.now() - R.lastInput < 30_000;
      if (busy || n % 4 === 0) invalidate();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [invalidate]);
  return null;
}

/** Compile every program before the intro starts (glass/reflector shaders stall the first frame otherwise). */
export function Warmup({ onReady }: { onReady: () => void }) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let live = true;
    const go = async () => {
      try {
        await gl.compileAsync(scene, camera);
      } catch {
        /* falls back to compiling on first draw */
      }
      if (live) {
        R.ready = true;
        onReady();
      }
    };
    const id = requestAnimationFrame(() => requestAnimationFrame(() => void go()));
    return () => {
      live = false;
      cancelAnimationFrame(id);
    };
  }, [gl, scene, camera, onReady]);
  return null;
}

export function Post({ tier }: { tier: TierSettings }) {
  const offset = useMemo(() => new THREE.Vector2(0.0007, 0.0005), []);
  if (!tier.bloom && !tier.grain) {
    return (
      <EffectComposer multisampling={0}>
        <ToneMapping mode={ToneMappingMode.AGX} />
        <Vignette offset={0.25} darkness={0.85} />
      </EffectComposer>
    );
  }
  const bloom = <Bloom intensity={0.55} luminanceThreshold={0.95} luminanceSmoothing={0.15} mipmapBlur radius={0.7} />;
  const tone = <ToneMapping mode={ToneMappingMode.AGX} />;
  const vignette = <Vignette offset={0.25} darkness={0.85} />;
  const grain = <Noise opacity={0.05} blendFunction={BlendFunction.SOFT_LIGHT} premultiply />;
  if (tier.aberration) {
    return (
      <EffectComposer multisampling={0}>
        {bloom}
        {tone}
        <ChromaticAberration offset={offset} radialModulation modulationOffset={0.35} />
        {vignette}
        {grain}
      </EffectComposer>
    );
  }
  return (
    <EffectComposer multisampling={0}>
      {bloom}
      {tone}
      {vignette}
      {grain}
    </EffectComposer>
  );
}

/** Light seen through the doorway: brightest low in the middle, falling off to the frame, like a lit room beyond. */
export function doorwayTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 92, 4, 32, 80, 96);
  g.addColorStop(0, "rgb(255,255,255)");
  g.addColorStop(0.45, "rgb(170,170,170)");
  g.addColorStop(1, "rgb(40,40,40)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
