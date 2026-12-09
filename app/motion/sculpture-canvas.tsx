"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { whenScrollIdle } from "./scroll-idle";
import {
  fullScreenTriangle,
  grainMaterial,
  particleMaterial,
  pearlMatcap,
  sampleParticles,
  studio,
} from "./sculpture-materials";
import type { Finish, Shape, Theme } from "./sculpture-section";

/**
 * Abstract sculptures, deliberately not the N2S mark: the logo is undecided.
 * Loaded only by sculpture-section.tsx, through next/dynamic.
 *
 * Perf rules (the film's lesson, docs/perf.md): frameloop "demand" so
 * nothing renders unless the pointer, scroll or an easing step asks; DPR
 * capped at 1.5; EVERY material (and the particles) compiled together at the
 * first scroll pause, before the canvas fades in, so switching material or
 * shape never compiles; no post-processing; input ignored off screen.
 *
 * Materials (round 5): clay (Lambert), glass (Phong + refraction cube),
 * pearl (matcap), chrome (Phong + reflection cube: a mirror finish),
 * iridescent (Physical iridescence, no transmission, lit by the studio
 * lights), particles (one uniform, all motion in the vertex shader). Combos:
 * chrome + grain (static noise drawn last, in WebGL), particles → clay (points
 * assemble, then the clay surface fades in).
 *
 * Measured, not guessed: a PMREM environment for a metalness-1 Standard
 * chrome cost a ~240 ms task, and compiling all programs in one go another
 * ~290 ms. So chrome reflects the canvas studio cube directly (no PMREM),
 * and the warm-up compiles one material per scroll pause.
 */
const COLORS = {
  dark: { clay: "#a29a8c", glass: "#2a2926", chrome: "#3a3936", irid: "#6f6b66", dots: "#ece6da", key: 2.0 },
  light: { clay: "#d2cabb", glass: "#d6d0c5", chrome: "#cfcac1", irid: "#d8d3ca", dots: "#2a2824", key: 2.4 },
} as const;

type Surface = "clay" | "glass" | "pearl" | "chrome" | "irid" | "clayFade";
const SURFACE: Record<Finish, Surface | null> = {
  clay: "clay",
  glass: "glass",
  pearl: "pearl",
  chrome: "chrome",
  irid: "irid",
  particles: null,
  chromeGrain: "chrome",
  particlesClay: "clayFade",
};
const usesPoints = (f: Finish) => f === "particles" || f === "particlesClay";

/** Scale a geometry so its bounding sphere has radius r, centred. */
function fit(g: THREE.BufferGeometry, r: number) {
  g.center();
  g.computeBoundingSphere();
  const k = r / g.boundingSphere!.radius;
  g.scale(k, k, k);
  return g;
}

/** Built once per shape, on first use; nothing is recomputed per frame. */
const SHAPES: Record<Shape, () => THREE.BufferGeometry> = {
  // S1: a soft twisted ribbon — a torus knot with a flattened tube.
  ribbon: () => {
    const g = new THREE.TorusKnotGeometry(1, 0.3, 240, 28, 2, 3);
    g.scale(1, 1, 0.55);
    g.computeVertexNormals();
    return fit(g, 1.45);
  },
  // S2: stacked rounded slabs, each turned a little against the one below.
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
  // S3: an organic blob — a sphere displaced once by layered sines.
  blob: () => {
    const base = new THREE.IcosahedronGeometry(1, 40);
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

/** Per-frame writes, kept outside the component (three objects are mutable
 *  by design; React's immutability lint can't see that). */
function drive(
  dots: THREE.ShaderMaterial,
  clayFade: THREE.MeshLambertMaterial,
  form: number,
  scale: number,
  fade: number,
) {
  const u = dots.uniforms;
  u.uForm!.value = form;
  u.uScale!.value = scale;
  u.uAlpha!.value = 1 - 0.9 * fade;
  clayFade.opacity = fade;
}

/** Keep the piece inside narrow canvases (the round-8 split layout): the
 *  camera backs off as the canvas gets taller than it is wide. */
function fitCamera(camera: THREE.Camera, aspect: number) {
  camera.position.z = 7 * Math.max(1, 0.85 / aspect);
}

const reduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Sculpture({
  shape,
  finish,
  theme,
  onReady,
}: {
  shape: Shape;
  finish: Finish;
  theme: Theme;
  onReady: () => void;
}) {
  const { gl, scene, camera, invalidate, size } = useThree();
  useEffect(() => {
    fitCamera(camera, size.width / size.height);
    invalidate();
  }, [camera, size, invalidate]);
  const group = useRef<THREE.Group>(null);
  const surface = useRef<THREE.Mesh>(null);
  const dots = useRef<THREE.Points>(null);
  const grain = useRef<THREE.Mesh>(null);
  const [triangle] = useState(fullScreenTriangle);
  const warmGroup = useRef<THREE.Group>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const warm = useRef(false);

  // Geometry and its particle sampling are cached per shape.
  const [cache] = useState(() => ({
    mesh: new Map<Shape, THREE.BufferGeometry>(),
    points: new Map<Shape, THREE.BufferGeometry>(),
  }));
  const geometry = useMemo(() => {
    let g = cache.mesh.get(shape);
    if (!g) {
      g = SHAPES[shape]();
      cache.mesh.set(shape, g);
    }
    return g;
  }, [cache, shape]);
  const pointsGeometry = useMemo(() => {
    let g = cache.points.get(shape);
    if (!g) {
      g = sampleParticles(geometry);
      cache.points.set(shape, g);
    }
    return g;
  }, [cache, shape, geometry]);
  useEffect(() => {
    invalidate();
  }, [geometry, invalidate]);

  const textures = useMemo(
    () => ({
      refract: { dark: studio("dark", THREE.CubeRefractionMapping), light: studio("light", THREE.CubeRefractionMapping) },
      reflect: { dark: studio("dark", THREE.CubeReflectionMapping), light: studio("light", THREE.CubeReflectionMapping) },
      pearl: pearlMatcap(),
    }),
    [],
  );

  const mats = useMemo(
    () => ({
      // Lambert, not Standard, for clay: same matte read, far smaller shader.
      clay: new THREE.MeshLambertMaterial(),
      clayFade: new THREE.MeshLambertMaterial({ transparent: true, opacity: 0 }),
      glass: new THREE.MeshPhongMaterial({
        envMap: textures.refract.dark,
        refractionRatio: 0.8,
        reflectivity: 0.9,
        combine: THREE.MixOperation,
        shininess: 140,
        specular: new THREE.Color("#ffffff"),
      }),
      pearl: new THREE.MeshMatcapMaterial({ matcap: textures.pearl }),
      // A mirror: the reflected studio dominates (reflectivity 1), the dark
      // base colour only shows where the cube is dark.
      chrome: new THREE.MeshPhongMaterial({
        envMap: textures.reflect.dark,
        combine: THREE.MixOperation,
        reflectivity: 0.92,
        shininess: 220,
        specular: new THREE.Color("#ffffff"),
      }),
      irid: new THREE.MeshPhysicalMaterial({
        metalness: 0.35,
        roughness: 0.3,
        iridescence: 1,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [120, 720],
        clearcoat: 0.6,
        clearcoatRoughness: 0.1,
      }),
      dots: particleMaterial(),
      grain: grainMaterial(),
    }),
    [textures],
  );

  useEffect(
    () => () => {
      cache.mesh.forEach((g) => g.dispose());
      cache.points.forEach((g) => g.dispose());
      triangle.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      textures.refract.dark.dispose();
      textures.refract.light.dispose();
      textures.reflect.dark.dispose();
      textures.reflect.light.dispose();
      textures.pearl.dispose();
    },
    [cache, mats, textures, triangle],
  );

  // Theme colours and studio cubes.
  useEffect(() => {
    const c = COLORS[theme];
    mats.clay.color.set(c.clay);
    mats.clayFade.color.set(c.clay);
    mats.glass.color.set(c.glass);
    mats.glass.setValues({ envMap: textures.refract[theme] });
    mats.chrome.color.set(c.chrome);
    mats.chrome.setValues({ envMap: textures.reflect[theme] });
    mats.irid.color.set(c.irid);
    (mats.dots.uniforms.uColor!.value as THREE.Color).set(c.dots);
    if (keyLight.current) keyLight.current.intensity = c.key;
    invalidate();
  }, [theme, mats, textures, invalidate]);

  // Eased pose and particle form; targets come from input below.
  const target = useRef({ x: 0, y: 0, spin: 0, form: 1 });
  const current = useRef({ x: 0, y: 0, spin: 0, form: 1 });

  // Which object shows: the surface mesh with the finish's material, the
  // points, or both (particles → clay).
  const show = () => {
    if (!warm.current || !surface.current || !dots.current || !grain.current) return;
    grain.current.visible = finish === "chromeGrain";
    const s = SURFACE[finish];
    surface.current.material = s ? mats[s] : mats.clay;
    surface.current.visible = !!s && s !== "clayFade";
    dots.current.visible = usesPoints(finish);
    current.current.form = -1; // force the form uniforms to refresh
    invalidate();
  };
  useEffect(show);

  // Warm-up: each material (and the points) is compiled on its own, each
  // in its own scroll pause, so no single blocking step is long and none
  // starts mid-scroll. The canvas fades in once all are done and a frame
  // has actually rendered.
  const firstFrame = useRef(false);
  useEffect(() => {
    const wg = warmGroup.current;
    if (!wg || warm.current) return;
    let cancelled = false;
    let cancelIdle = () => {};
    const pause = () =>
      new Promise<void>((r) => {
        cancelIdle = whenScrollIdle(r);
      });
    (async () => {
      for (const obj of [...wg.children]) {
        await pause();
        if (cancelled) return;
        obj.visible = true;
        await gl.compileAsync(obj, camera, scene);
        obj.visible = false;
      }
      if (cancelled) return;
      warm.current = true;
      firstFrame.current = true;
      show();
    })();
    return () => {
      cancelled = true;
      cancelIdle();
    };
    // Runs once; later changes are handled by show().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Input → targets (refs declared above). Easing happens in useFrame,
  // which re-requests frames only until everything has settled.
  useEffect(() => {
    if (reduced()) return; // a static pose, particles formed
    const host = gl.domElement.parentElement!;
    let visible = false;
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
    });
    io.observe(host);
    const onPointer = (e: PointerEvent) => {
      if (!visible) return;
      target.current.x = (e.clientY / innerHeight - 0.5) * 0.6;
      target.current.y = (e.clientX / innerWidth - 0.5) * 0.8;
      invalidate();
    };
    const onScroll = () => {
      if (!visible) return;
      const r = host.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight - r.top) / (innerHeight + r.height)));
      target.current.spin = (p - 0.5) * Math.PI * 1.2;
      // Formed when the section's centre is near the viewport's centre.
      const off = Math.abs(r.top + r.height / 2 - innerHeight / 2) / innerHeight;
      target.current.form = 1 - THREE.MathUtils.smoothstep(off, 0.08, 0.6);
      invalidate();
    };
    addEventListener("pointermove", onPointer, { passive: true });
    addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => {
      io.disconnect();
      removeEventListener("pointermove", onPointer);
      removeEventListener("scroll", onScroll);
    };
  }, [gl, invalidate]);

  useFrame((state, dt) => {
    if (firstFrame.current) {
      // This frame is being drawn now; reveal on the next one.
      firstFrame.current = false;
      requestAnimationFrame(onReady);
    }
    const g = group.current;
    if (!g) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    const c = current.current;
    const t = target.current;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.spin += (t.spin - c.spin) * k;
    c.form = c.form < 0 ? t.form : c.form + (t.form - c.form) * k;
    g.rotation.set(-0.18 + c.x, -0.35 + c.y + c.spin, 0.08);

    // The one uniform the particles need, plus the clay cross-fade.
    const fade = finish === "particlesClay" ? THREE.MathUtils.smoothstep(c.form, 0.82, 0.99) : 0;
    const scale = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    drive(mats.dots, mats.clayFade, c.form, scale, fade);
    if (finish === "particlesClay" && surface.current) surface.current.visible = fade > 0.01;

    const moving =
      Math.abs(t.x - c.x) + Math.abs(t.y - c.y) + Math.abs(t.spin - c.spin) + Math.abs(t.form - c.form);
    if (moving > 1e-4) invalidate();
  });

  return (
    <>
      <group ref={group} rotation={[-0.18, -0.35, 0.08]}>
        {/* Hidden until warm-up: a visible object would compile on mount. */}
        <mesh ref={surface} geometry={geometry} material={mats.clay} visible={false} />
        <points ref={dots} geometry={pointsGeometry} material={mats.dots} visible={false} />
      </group>
      {/* C1's grain: last in draw order, over everything in the canvas. */}
      <mesh ref={grain} geometry={triangle} material={mats.grain} visible={false} frustumCulled={false} renderOrder={10} />
      {/* Warm-up only: one hidden object per program, compiled one by one. */}
      <group ref={warmGroup}>
        {(["clay", "clayFade", "glass", "pearl", "chrome", "irid"] as const).map((m) => (
          <mesh key={m} geometry={geometry} material={mats[m]} visible={false} />
        ))}
        <points geometry={pointsGeometry} material={mats.dots} visible={false} />
        <mesh geometry={triangle} material={mats.grain} visible={false} frustumCulled={false} />
      </group>
      <hemisphereLight args={["#ffffff", "#5e584e", 1.1]} />
      <directionalLight ref={keyLight} position={[3, 4, 5]} intensity={2.0} />
      <directionalLight position={[-4, -1, 2]} intensity={0.35} />
      {/* A rim from behind: gives chrome an edge and iridescence a sheen. */}
      <directionalLight position={[-2, 3, -4]} intensity={0.8} />
    </>
  );
}

export default function SculptureCanvas(props: {
  shape: Shape;
  finish: Finish;
  theme: Theme;
  onReady: () => void;
}) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 30, position: [0, 0, 7] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Sculpture {...props} />
    </Canvas>
  );
}
