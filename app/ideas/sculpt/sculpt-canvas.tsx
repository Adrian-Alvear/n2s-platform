"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import {
  fullScreenTriangle,
  grainMaterial,
  particleMaterial,
  pearlMatcap,
  studio,
} from "../../motion/sculpture-materials";
import type { Finish } from "../../motion/sculpture-section";
import type { Theme } from "../lib/client";
import { formParams, shapeInto } from "../lib/form";
import { formSphere, pointsFor, warmUp, watchVisible } from "../lib/three-kit";

/**
 * /ideas/sculpt's one canvas, loaded through next/dynamic. The kit's eight
 * finishes (sculpture-canvas.tsx, round 5), on a form computed from the
 * visitor's text (lib/form.ts). On each change the vertices and normals
 * ease from the old form to the new one on the CPU (~11k vertices; normals
 * are computed once per change, never per frame); otherwise nothing renders (frameloop "demand"). Every
 * program is compiled in the kit's warm-up before the canvas fades in.
 * Reduced motion: the new form appears at once.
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

export type SculptApi = { snapshot: () => string };

/** Per-frame writes, kept outside the component (see the kit's drive()). */
function ease(cur: Float32Array, to: Float32Array, k: number) {
  let moving = 0;
  for (let i = 0; i < cur.length; i++) {
    const d = to[i]! - cur[i]!;
    cur[i]! += d * k;
    moving = Math.max(moving, Math.abs(d));
  }
  return moving;
}
function driveDots(dots: THREE.ShaderMaterial, clayFade: THREE.MeshLambertMaterial, form: number, scale: number, fade: number) {
  const u = dots.uniforms;
  u.uForm!.value = form;
  u.uScale!.value = scale;
  u.uAlpha!.value = 1 - 0.9 * fade;
  clayFade.opacity = fade;
}

function Sculpture({
  text,
  theme,
  reduced,
  onReady,
  onApi,
}: {
  text: string;
  theme: Theme;
  reduced: boolean;
  onReady: () => void;
  onApi: (api: SculptApi) => void;
}) {
  const { gl, scene, camera, invalidate, size } = useThree();
  const sphere = useMemo(() => formSphere(), []);
  const [goal] = useState(() => new Float32Array(sphere.dirs.length));
  const dotsGeom = useMemo(() => pointsFor(sphere.geometry, sphere.dirs), [sphere]);
  const [triangle] = useState(fullScreenTriangle);
  const params = useMemo(() => formParams(text), [text]);
  const finish = params.finish;

  useEffect(() => {
    camera.position.z = 7 * Math.max(1, 0.85 / (size.width / size.height));
    invalidate();
  }, [camera, size, invalidate]);

  const textures = useMemo(
    () => ({
      refract: { dark: studio("dark", THREE.CubeRefractionMapping), light: studio("light", THREE.CubeRefractionMapping) },
      reflect: { dark: studio("dark", THREE.CubeReflectionMapping), light: studio("light", THREE.CubeReflectionMapping) },
      pearl: pearlMatcap(),
    }),
    [],
  );
  // The kit's materials, set up exactly as in sculpture-canvas.tsx.
  const mats = useMemo(
    () => ({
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
      sphere.geometry.dispose();
      dotsGeom.dispose();
      triangle.dispose();
      Object.values(mats).forEach((m) => m.dispose());
      textures.refract.dark.dispose();
      textures.refract.light.dispose();
      textures.reflect.dark.dispose();
      textures.reflect.light.dispose();
      textures.pearl.dispose();
    },
    [sphere, dotsGeom, triangle, mats, textures],
  );

  const keyLight = useRef<THREE.DirectionalLight>(null);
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

  // Text → goal positions. The first form is written straight in.
  const first = useRef(true);
  const form = useRef({ cur: 1, to: 1 });
  const morphing = useRef(false);
  // Normals are computed once per change on a scratch geometry and then
  // lerped with the positions, so a morph frame does no normal maths.
  const scratch = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setIndex(sphere.geometry.index);
    g.setAttribute("position", new THREE.BufferAttribute(goal, 3));
    return g;
  }, [sphere, goal]);
  useEffect(() => () => scratch.dispose(), [scratch]);
  useEffect(() => {
    shapeInto(goal, sphere.dirs, params);
    scratch.attributes.position!.needsUpdate = true;
    scratch.computeVertexNormals();
    const pos = sphere.geometry.attributes.position as THREE.BufferAttribute;
    if (first.current || reduced) {
      (pos.array as Float32Array).set(goal);
      pos.needsUpdate = true;
      sphere.geometry.setAttribute("normal", scratch.attributes.normal!.clone());
      first.current = false;
    } else {
      morphing.current = true;
      // Particles loosen and gather again on each change.
      if (usesPoints(params.finish)) form.current.cur = Math.min(form.current.cur, 0.55);
    }
    invalidate();
  }, [params, goal, sphere, scratch, reduced, invalidate]);

  const group = useRef<THREE.Group>(null);
  const surface = useRef<THREE.Mesh>(null);
  const dots = useRef<THREE.Points>(null);
  const grain = useRef<THREE.Mesh>(null);
  const warmGroup = useRef<THREE.Group>(null);
  const warm = useRef(false);
  const firstFrame = useRef(false);

  const show = () => {
    if (!warm.current || !surface.current || !dots.current || !grain.current) return;
    grain.current.visible = finish === "chromeGrain";
    const s = SURFACE[finish];
    surface.current.material = s ? mats[s] : mats.clay;
    surface.current.visible = !!s && s !== "clayFade";
    dots.current.visible = usesPoints(finish);
    invalidate();
  };
  useEffect(show);

  useEffect(() => {
    const wg = warmGroup.current;
    if (!wg) return;
    const [done, cancel] = warmUp(gl, wg, camera, scene);
    done.then((ok) => {
      if (!ok) return;
      warm.current = true;
      firstFrame.current = true;
      show();
    });
    return cancel;
    // Runs once; later changes go through show().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    onApi({
      // Same task as the render, so the drawing buffer is still there.
      snapshot: () => {
        gl.render(scene, camera);
        return gl.domElement.toDataURL("image/png");
      },
    });
  }, [gl, scene, camera, onApi]);

  // Pointer → tilt, only while the canvas is on screen.
  const tilt = useRef({ x: 0, y: 0, cx: 0, cy: 0 });
  useEffect(() => {
    if (reduced) return;
    const vis = watchVisible(gl.domElement.parentElement!);
    const onPointer = (e: PointerEvent) => {
      if (!vis.visible()) return;
      tilt.current.x = (e.clientY / innerHeight - 0.5) * 0.5;
      tilt.current.y = (e.clientX / innerWidth - 0.5) * 0.9;
      invalidate();
    };
    addEventListener("pointermove", onPointer, { passive: true });
    return () => {
      vis.stop();
      removeEventListener("pointermove", onPointer);
    };
  }, [gl, reduced, invalidate]);

  useFrame((state, dt) => {
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(onReady);
    }
    const k = 1 - Math.exp(-Math.min(dt, 0.1) * 6);
    let moving = 0;
    if (morphing.current) {
      const pos = sphere.geometry.attributes.position as THREE.BufferAttribute;
      const nrm = sphere.geometry.attributes.normal as THREE.BufferAttribute;
      const m = ease(pos.array as Float32Array, goal, k);
      ease(nrm.array as Float32Array, scratch.attributes.normal!.array as Float32Array, k);
      pos.needsUpdate = true;
      nrm.needsUpdate = true;
      if (m < 1e-3) morphing.current = false;
      moving += m;
    }
    const f = form.current;
    f.cur += (f.to - f.cur) * k;
    if (f.to - f.cur < 1e-3) f.cur = f.to;
    moving += f.to - f.cur;

    const t = tilt.current;
    t.cx += (t.x - t.cx) * k;
    t.cy += (t.y - t.cy) * k;
    moving += Math.abs(t.x - t.cx) + Math.abs(t.y - t.cy);
    group.current?.rotation.set(-0.18 + t.cx, -0.35 + t.cy, 0.08);

    const fade = finish === "particlesClay" ? THREE.MathUtils.smoothstep(f.cur, 0.82, 0.99) : 0;
    const scale = (state.size.height * state.viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(15)));
    driveDots(mats.dots, mats.clayFade, f.cur, scale, fade);
    if (finish === "particlesClay" && surface.current && warm.current) surface.current.visible = fade > 0.01;

    if (moving > 1e-4) invalidate();
  });

  return (
    <>
      <group ref={group} rotation={[-0.18, -0.35, 0.08]}>
        <mesh ref={surface} geometry={sphere.geometry} material={mats.clay} visible={false} />
        <points ref={dots} geometry={dotsGeom} material={mats.dots} visible={false} frustumCulled={false} />
      </group>
      <mesh ref={grain} geometry={triangle} material={mats.grain} visible={false} frustumCulled={false} renderOrder={10} />
      <group ref={warmGroup}>
        {(["clay", "clayFade", "glass", "pearl", "chrome", "irid"] as const).map((m) => (
          <mesh key={m} geometry={sphere.geometry} material={mats[m]} visible={false} />
        ))}
        <points geometry={dotsGeom} material={mats.dots} visible={false} frustumCulled={false} />
        <mesh geometry={triangle} material={mats.grain} visible={false} frustumCulled={false} />
      </group>
      <hemisphereLight args={["#ffffff", "#5e584e", 1.1]} />
      <directionalLight ref={keyLight} position={[3, 4, 5]} intensity={2.0} />
      <directionalLight position={[-4, -1, 2]} intensity={0.35} />
      <directionalLight position={[-2, 3, -4]} intensity={0.8} />
    </>
  );
}

export default function SculptCanvas(props: {
  text: string;
  theme: Theme;
  reduced: boolean;
  onReady: () => void;
  onApi: (api: SculptApi) => void;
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
