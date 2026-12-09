"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { markShapes } from "@/components/film/mark";
import type { Finish, Theme } from "./sculpture-section";

/**
 * Loaded only by sculpture-section.tsx, through next/dynamic. Perf rules
 * (the film's lesson, docs/perf.md): frameloop "demand" so nothing renders
 * unless the pointer, scroll or an easing step asks; DPR capped at 1.5;
 * both materials compiled before the canvas fades in; no post-processing;
 * input ignored while the section is off screen.
 *
 * No PMREM / RoomEnvironment: generating them compiled extra shaders and
 * cost a ~260 ms task as the section arrived. The clay is lit by plain
 * lights; the glass refracts a tiny studio drawn with the 2D canvas API
 * (no shader at all), one per theme.
 */
const COLORS = {
  dark: { clay: "#a29a8c", glass: "#2a2926", key: 2.0 },
  light: { clay: "#d2cabb", glass: "#d6d0c5", key: 2.4 },
} as const;

/** A studio cube for fake refraction: a soft vertical gradient with bright
 *  softbox strips (and dark ones on light), drawn once per theme. */
function studio(theme: Theme): THREE.CubeTexture {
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
  t.mapping = THREE.CubeRefractionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

const reduced = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Mark({ finish, theme, onReady }: { finish: Finish; theme: Theme; onReady: () => void }) {
  const { gl, scene, camera, invalidate } = useThree();
  const group = useRef<THREE.Group>(null);
  const clayMesh = useRef<THREE.Mesh>(null);
  const glassMesh = useRef<THREE.Mesh>(null);
  const keyLight = useRef<THREE.DirectionalLight>(null);
  const warm = useRef(false);

  // Same mark as the film, with fewer segments: it is drawn at one size here.
  const geometry = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(markShapes(), {
      depth: 0.34,
      bevelEnabled: true,
      bevelThickness: 0.06,
      bevelSize: 0.045,
      bevelSegments: 3,
      curveSegments: 32,
    });
    g.center();
    g.scale(1.25, 1.25, 1.25);
    g.computeVertexNormals();
    return g;
  }, []);

  const envs = useMemo(() => ({ dark: studio("dark"), light: studio("light") }), []);

  const clay = useMemo(
    // Lambert, not Standard: same matte read, and a far smaller shader to
    // compile (Standard alone cost a ~160 ms task here).
    () => new THREE.MeshLambertMaterial(),
    [],
  );
  const glass = useMemo(
    () =>
      new THREE.MeshPhongMaterial({
        envMap: envs.dark,
        refractionRatio: 0.8,
        reflectivity: 0.9,
        combine: THREE.MixOperation,
        shininess: 140,
        specular: new THREE.Color("#ffffff"),
      }),
    [envs],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      clay.dispose();
      glass.dispose();
      envs.dark.dispose();
      envs.light.dispose();
    },
    [geometry, clay, glass, envs],
  );

  // Theme colours.
  useEffect(() => {
    clay.color.set(COLORS[theme].clay);
    glass.color.set(COLORS[theme].glass);
    glass.setValues({ envMap: envs[theme] });
    if (keyLight.current) keyLight.current.intensity = COLORS[theme].key;
    invalidate();
  }, [theme, clay, glass, envs, invalidate]);

  // Warm-up: compile both programs before anything is shown, then fade in
  // after the first real frame (two rAFs, so it has been presented).
  useEffect(() => {
    const a = clayMesh.current;
    const b = glassMesh.current;
    if (!a || !b || warm.current) return;
    warm.current = true;
    a.visible = b.visible = true;
    gl.compileAsync(scene, camera).then(() => {
      a.visible = finish === "clay";
      b.visible = finish === "glass";
      invalidate();
      requestAnimationFrame(() => requestAnimationFrame(onReady));
    });
    // Runs once: later finish changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!warm.current || !clayMesh.current || !glassMesh.current) return;
    clayMesh.current.visible = finish === "clay";
    glassMesh.current.visible = finish === "glass";
    invalidate();
  }, [finish, invalidate]);

  // Input → targets. Easing happens in useFrame, which re-requests frames
  // only until the object has settled.
  const target = useRef({ x: 0, y: 0, spin: 0 });
  const current = useRef({ x: 0, y: 0, spin: 0 });
  useEffect(() => {
    if (reduced()) return; // a static pose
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

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    const c = current.current;
    const t = target.current;
    c.x += (t.x - c.x) * k;
    c.y += (t.y - c.y) * k;
    c.spin += (t.spin - c.spin) * k;
    g.rotation.set(-0.18 + c.x, -0.35 + c.y + c.spin, 0.08);
    if (Math.abs(t.x - c.x) + Math.abs(t.y - c.y) + Math.abs(t.spin - c.spin) > 1e-4) invalidate();
  });

  return (
    <>
      <group ref={group} rotation={[-0.18, -0.35, 0.08]}>
        <mesh ref={clayMesh} geometry={geometry} material={clay} />
        <mesh ref={glassMesh} geometry={geometry} material={glass} />
      </group>
      <hemisphereLight args={["#ffffff", "#5e584e", 1.1]} />
      <directionalLight ref={keyLight} position={[3, 4, 5]} intensity={2.0} />
      <directionalLight position={[-4, -1, 2]} intensity={0.35} />
    </>
  );
}

export default function SculptureCanvas(props: { finish: Finish; theme: Theme; onReady: () => void }) {
  return (
    <Canvas
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ fov: 30, position: [0, 0, 7] }}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden="true"
    >
      <Mark {...props} />
    </Canvas>
  );
}
