"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import {
  mergeGeometries,
  mergeVertices,
} from "three/addons/utils/BufferGeometryUtils.js";
import { whenScrollIdle } from "../../motion/scroll-idle";
import {
  particleMaterial,
  pearlMatcap,
  sampleParticles,
  studio,
} from "../../motion/sculpture-materials";
import type { Theme } from "../../motion/sculpture-section";

/**
 * Layer 1 — the travelling sculpture. ONE canvas, fixed behind the whole
 * page. Each section marked [data-station] is a stop; between two stops the
 * sculpture moves and scales to the next pose, and its shape and material
 * change by dissolving: the old surface fades into its own particles, they
 * scatter, the next shape's particles gather, and its surface fades in. A
 * particle-only stop (Studio) simply stays as points.
 *
 * Shapes are the bench's S1/S2/S3 (sculpture-canvas.tsx, rebuilt here so the
 * bench stays untouched). Every program is compiled up front, one per scroll
 * pause, before the canvas fades in, so no stop ever compiles mid-scroll.
 * frameloop "demand": frames render only while something eases.
 */
type Shape = "ribbon" | "slabs" | "blob";
type Finish = "clay" | "chrome" | "pearl" | "particles";
type Pose = { x: number; y: number; s: number };
type Station = { shape: Shape; finish: Finish; desk: Pose; phone: Pose };

/** x, y in half-viewport units (-1..1), s = object height / viewport height. */
const STATIONS: Station[] = [
  {
    shape: "ribbon",
    finish: "clay",
    desk: { x: 0.44, y: 0, s: 0.62 },
    phone: { x: 0.42, y: -0.62, s: 0.3 },
  },
  {
    shape: "slabs",
    finish: "chrome",
    desk: { x: 0.62, y: 0.42, s: 0.32 },
    phone: { x: 0.5, y: 0.62, s: 0.2 },
  },
  {
    shape: "blob",
    finish: "particles",
    desk: { x: 0.74, y: 0.3, s: 0.4 },
    phone: { x: 0.45, y: -0.6, s: 0.3 },
  },
  {
    shape: "ribbon",
    finish: "pearl",
    desk: { x: 0.62, y: 0.42, s: 0.36 },
    phone: { x: 0.45, y: -0.62, s: 0.26 },
  },
];

function fit(g: THREE.BufferGeometry, r: number) {
  g.center();
  g.computeBoundingSphere();
  const k = r / g.boundingSphere!.radius;
  g.scale(k, k, k);
  return g;
}
const SHAPES: Record<Shape, () => THREE.BufferGeometry> = {
  ribbon: () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 200, 24, 2, 3);
    g.scale(1, 1, 0.55);
    g.computeVertexNormals();
    return fit(g, 1.45);
  },
  slabs: () => {
    const parts = [
      [2.0, 0.34, 1.1, -0.62, 0.0],
      [1.6, 0.34, 1.3, -0.2, 0.35],
      [1.25, 0.34, 0.9, 0.22, -0.3],
      [0.7, 0.62, 0.7, 0.72, 0.15],
    ].map(([w, h, d, y, turn]) => {
      const b = new RoundedBoxGeometry(w, h, d, 4, 0.12);
      b.rotateY(turn!);
      b.translate(0, y!, 0);
      return b;
    });
    const g = mergeGeometries(parts)!;
    parts.forEach((b) => b.dispose());
    return fit(g, 1.45);
  },
  blob: () => {
    const base = new THREE.IcosahedronGeometry(1, 32);
    base.deleteAttribute("normal");
    base.deleteAttribute("uv");
    const g = mergeVertices(base);
    base.dispose();
    const p = g.attributes.position as THREE.BufferAttribute;
    const v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize();
      const n =
        0.16 * Math.sin(2.1 * v.x + 1.3) * Math.cos(1.7 * v.y - 0.4) +
        0.1 * Math.sin(3.3 * v.y + 2.0 * v.z) +
        0.06 * Math.cos(4.1 * v.z - 2.7 * v.x);
      v.multiplyScalar(1 + n);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return fit(g, 1.35);
  },
};

const COLORS = {
  dark: { clay: "#a29a8c", chrome: "#3a3936", dots: "#ece6da", key: 2.0 },
  light: { clay: "#d2cabb", chrome: "#cfcac1", dots: "#2a2824", key: 2.4 },
} as const;

const ss = THREE.MathUtils.smoothstep;
const lerp = THREE.MathUtils.lerp;
const FOV = 30;
const CAM_Z = 7;
const VIEW_H = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/** Per-frame writes to three objects, outside the component (lint). */
function setOpacity(m: THREE.Material, o: number) {
  m.opacity = o;
}
function setPoints(
  m: THREE.ShaderMaterial,
  form: number,
  alpha: number,
  scale: number,
) {
  m.uniforms.uForm!.value = form;
  m.uniforms.uAlpha!.value = alpha;
  m.uniforms.uScale!.value = scale;
}

/** Station centres in document coordinates, measured on resize only. */
function measure(): number[] {
  return [...document.querySelectorAll<HTMLElement>("[data-station]")].map(
    (el) => {
      const r = el.getBoundingClientRect();
      return r.top + scrollY + Math.min(r.height, innerHeight) / 2;
    },
  );
}
/** Fractional stop index for the current scroll: 1.5 = halfway 1 → 2. */
function progress(centres: number[]): number {
  const vc = scrollY + innerHeight / 2;
  if (!centres.length || vc <= centres[0]!) return 0;
  for (let i = 0; i < centres.length - 1; i++) {
    if (vc < centres[i + 1]!)
      return i + (vc - centres[i]!) / (centres[i + 1]! - centres[i]!);
  }
  return centres.length - 1;
}

function World({ theme, onReady }: { theme: Theme; onReady: () => void }) {
  const { gl, scene, camera, invalidate, size } = useThree();
  const group = useRef<THREE.Group>(null);
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);
  const ptsA = useRef<THREE.Points>(null);
  const ptsB = useRef<THREE.Points>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const warmGroup = useRef<THREE.Group>(null);
  // heroWarm: clay compiled, the first stop can show. allWarm: every
  // program compiled and every shape sampled; until then the sculpture
  // holds at the first stop (fading out if the page is scrolled away), so
  // nothing ever compiles mid-scroll.
  const heroWarm = useRef(false);
  const allWarm = useRef(false);
  const firstFrame = useRef(false);

  const geo = useMemo(() => {
    const mesh = {
      ribbon: SHAPES.ribbon(),
      slabs: SHAPES.slabs(),
      blob: SHAPES.blob(),
    };
    return { mesh, points: new Map<Shape, THREE.BufferGeometry>() };
  }, []);
  // Particle samplings are built in the warm-up pauses, not on mount.
  const pointsOf = (s: Shape) => {
    let g = geo.points.get(s);
    if (!g) {
      g = sampleParticles(geo.mesh[s]);
      geo.points.set(s, g);
    }
    return g;
  };

  const tex = useMemo(
    () => ({
      reflect: {
        dark: studio("dark", THREE.CubeReflectionMapping),
        light: studio("light", THREE.CubeReflectionMapping),
      },
      pearl: pearlMatcap(),
    }),
    [],
  );
  const mats = useMemo(() => {
    const t = { transparent: true, opacity: 0 } as const;
    return {
      clay: new THREE.MeshLambertMaterial(t),
      chrome: new THREE.MeshPhongMaterial({
        ...t,
        envMap: tex.reflect.dark,
        combine: THREE.MixOperation,
        reflectivity: 0.92,
        shininess: 220,
        specular: new THREE.Color("#ffffff"),
      }),
      pearl: new THREE.MeshMatcapMaterial({ ...t, matcap: tex.pearl }),
      dotsA: particleMaterial(),
      dotsB: particleMaterial(),
    };
  }, [tex]);

  useEffect(
    () => () => {
      Object.values(geo.mesh).forEach((g) => g.dispose());
      geo.points.forEach((g) => g.dispose());
      Object.values(mats).forEach((m) => m.dispose());
      tex.reflect.dark.dispose();
      tex.reflect.light.dispose();
      tex.pearl.dispose();
    },
    [geo, mats, tex],
  );

  useEffect(() => {
    const c = COLORS[theme];
    mats.clay.color.set(c.clay);
    mats.chrome.color.set(c.chrome);
    mats.chrome.setValues({ envMap: tex.reflect[theme] });
    (mats.dotsA.uniforms.uColor!.value as THREE.Color).set(c.dots);
    (mats.dotsB.uniforms.uColor!.value as THREE.Color).set(c.dots);
    if (keyLight.current) keyLight.current.intensity = c.key;
    invalidate();
  }, [theme, mats, tex, invalidate]);

  // Scroll and pointer set targets; useFrame eases toward them.
  const target = useRef({ p: 0, tx: 0, ty: 0 });
  const cur = useRef({ p: -1, tx: 0, ty: 0 });
  useEffect(() => {
    let centres = measure();
    const onScroll = () => {
      target.current.p = progress(centres);
      invalidate();
    };
    const onResize = () => {
      centres = measure();
      onScroll();
    };
    const onPointer = (e: PointerEvent) => {
      target.current.tx = (e.clientY / innerHeight - 0.5) * 0.5;
      target.current.ty = (e.clientX / innerWidth - 0.5) * 0.7;
      invalidate();
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(document.body);
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("pointermove", onPointer, { passive: true });
    onResize();
    return () => {
      ro.disconnect();
      removeEventListener("scroll", onScroll);
      removeEventListener("pointermove", onPointer);
    };
  }, [invalidate]);

  // Warm-up: sample each shape's particles, then compile each program,
  // one step per scroll pause.
  useEffect(() => {
    const wg = warmGroup.current;
    if (!wg) return;
    let cancelled = false;
    let cancelIdle = () => {};
    const pause = () =>
      new Promise<void>((r) => (cancelIdle = whenScrollIdle(r)));
    const compile = async (obj: THREE.Object3D) => {
      if (obj instanceof THREE.Points) obj.geometry = pointsOf("blob");
      obj.visible = true;
      await gl.compileAsync(obj, camera, scene);
      obj.visible = false;
    };
    (async () => {
      const [clay, ...rest] = [...wg.children];
      await pause();
      if (cancelled) return;
      await compile(clay!);
      if (cancelled) return;
      heroWarm.current = true;
      firstFrame.current = true;
      invalidate();
      for (const s of ["ribbon", "slabs", "blob"] as const) {
        await pause();
        if (cancelled) return;
        pointsOf(s);
      }
      for (const obj of rest) {
        await pause();
        if (cancelled) return;
        await compile(obj);
      }
      if (cancelled) return;
      allWarm.current = true;
      invalidate();
    })();
    return () => {
      cancelled = true;
      cancelIdle();
    };
    // Once; the warm-up owns its own sequencing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFrame((state, dt) => {
    if (!heroWarm.current) return;
    const ready = allWarm.current;
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(onReady);
    }
    const g = group.current;
    const a = ptsA.current;
    const b = ptsB.current;
    if (!g || !a || !b) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 4);
    const c = cur.current;
    const t = target.current;
    const tp = ready ? t.p : 0;
    c.p = c.p < 0 ? tp : c.p + (tp - c.p) * k;
    c.tx += (t.tx - c.tx) * k;
    c.ty += (t.ty - c.ty) * k;

    const last = STATIONS.length - 1;
    const i = Math.min(Math.floor(c.p), last);
    const f = i >= last ? 0 : c.p - i;
    const from = STATIONS[i]!;
    const to = STATIONS[Math.min(i + 1, last)]!;
    const phone = state.size.width < 768;
    const pa = phone ? from.phone : from.desk;
    const pb = phone ? to.phone : to.desk;
    const e = ss(f, 0, 1);
    const aspect = state.size.width / state.size.height;
    g.position.set(
      (lerp(pa.x, pb.x, e) * (VIEW_H * aspect)) / 2,
      (lerp(pa.y, pb.y, e) * VIEW_H) / 2,
      0,
    );
    g.scale.setScalar((lerp(pa.s, pb.s, e) * VIEW_H) / 2.9);
    g.rotation.set(-0.18 + c.tx, -0.35 + c.ty + c.p * 1.3, 0.08);

    // Surfaces: the stop's mesh at rest; out over 0.1–0.4, in over 0.6–0.9.
    const outA = 1 - ss(f, 0.1, 0.4);
    const inB = ss(f, 0.6, 0.9);
    // Particle-only stops have no mesh (and must not touch clay's opacity).
    const hold = ready ? 1 : 1 - ss(t.p, 0.15, 0.45);
    meshRefs.current.forEach((m, j) => {
      if (!m || STATIONS[j]!.finish === "particles") return;
      const o = j === i ? outA : j === i + 1 && i < last ? inB : 0;
      const op = o * hold;
      m.visible = op > 0.005;
      setOpacity(m.material as THREE.Material, op);
    });
    // Points: A carries the leaving shape (scatters by 0.5), B the arriving
    // one (gathers from 0.5). A particle stop keeps its points at rest.
    const scale =
      (state.size.height * state.viewport.dpr) /
      (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    const aRest = from.finish === "particles";
    const bRest = to.finish === "particles" && i < last;
    const alphaA = (aRest ? 1 : ss(f, 0.05, 0.2)) * (1 - ss(f, 0.4, 0.5));
    const alphaB =
      i < last ? ss(f, 0.5, 0.6) * (bRest ? 1 : 1 - ss(f, 0.82, 0.95)) : 0;
    a.visible = ready && alphaA > 0.005;
    b.visible = ready && alphaB > 0.005;
    if (ready) {
      a.geometry = pointsOf(from.shape);
      b.geometry = pointsOf(to.shape);
      // A partial dissolve: points loosen to 55 % formed, never a full
      // scatter, so the cloud stays near the piece and off the text.
      setPoints(
        mats.dotsA,
        1 - 0.45 * ss(f, 0.1, 0.5),
        alphaA * (aRest ? 1 : 0.85),
        scale,
      );
      setPoints(
        mats.dotsB,
        0.55 + 0.45 * ss(f, 0.5, 0.9),
        alphaB * (bRest ? 1 : 0.85),
        scale,
      );
    }

    const moving =
      Math.abs(tp - c.p) + Math.abs(t.tx - c.tx) + Math.abs(t.ty - c.ty);
    if (moving > 1e-4) invalidate();
  });

  // One material instance per finish; each surface finish appears once in
  // STATIONS, so every stop's opacity is independent.
  const matFor = (f: Finish) =>
    f === "chrome" ? mats.chrome : f === "pearl" ? mats.pearl : mats.clay;
  return (
    <>
      <group ref={group}>
        {STATIONS.map((s, j) =>
          s.finish === "particles" ? null : (
            <mesh
              key={j}
              ref={(m) => {
                meshRefs.current[j] = m;
              }}
              geometry={geo.mesh[s.shape]}
              material={matFor(s.finish)}
              visible={false}
            />
          ),
        )}
        <points
          ref={ptsA}
          geometry={geo.mesh.ribbon}
          material={mats.dotsA}
          visible={false}
        />
        <points
          ref={ptsB}
          geometry={geo.mesh.ribbon}
          material={mats.dotsB}
          visible={false}
        />
      </group>
      <group ref={warmGroup}>
        {(["clay", "chrome", "pearl"] as const).map((m) => (
          <mesh
            key={m}
            geometry={geo.mesh.blob}
            material={mats[m]}
            visible={false}
          />
        ))}
        <points
          geometry={geo.mesh.blob}
          material={mats.dotsA}
          visible={false}
        />
        <points
          geometry={geo.mesh.blob}
          material={mats.dotsB}
          visible={false}
        />
      </group>
      <hemisphereLight args={["#ffffff", "#5e584e", 1.1]} />
      <directionalLight ref={keyLight} position={[3, 4, 5]} intensity={2.0} />
      <directionalLight position={[-4, -1, 2]} intensity={0.35} />
      <directionalLight position={[-2, 3, -4]} intensity={0.8} />
      <Resize w={size.width} h={size.height} />
    </>
  );
}

/** Re-render once on resize so the pose maths reads the new aspect. */
function Resize({ w, h }: { w: number; h: number }) {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => invalidate(), [w, h, invalidate]);
  return null;
}

export default function WorldCanvas(props: {
  theme: Theme;
  onReady: () => void;
}) {
  // Full-viewport canvas: DPR capped lower than the bench's boxed stage.
  const [dpr] = useState<[number, number]>([1, 1.25]);
  return (
    <Canvas
      frameloop="demand"
      dpr={dpr}
      camera={{ fov: FOV, position: [0, 0, CAM_Z] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <World {...props} />
    </Canvas>
  );
}
