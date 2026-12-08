"use client";

import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import { prefersReducedMotion } from "@/lib/motion";
import { Shards, prepareShards } from "./Shards";
import { Backdrop } from "./Backdrop";
import { FilmCamera } from "./FilmCamera";
import { film } from "./film";

class CatchErrors extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    if (process.env.NODE_ENV !== "production") console.error("[film]", error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/**
 * Development tooling: window.__n2sSnap(width) captures the next rendered
 * frame into window.__n2sLastSnap as a JPEG data URL. Captured inside the
 * render loop, after post-processing, so it is what the viewer actually sees.
 */
function DevSnapshot() {
  const { gl } = useThree();
  const pending = useRef<number | null>(null);
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__n2sSnap = (width = 640) => {
      pending.current = width;
      return "requested";
    };
    w.__n2sFilmGL = gl;
  }, [gl]);
  useFrame(() => {
    if (pending.current === null) return;
    const width = pending.current;
    pending.current = null;
    const src = gl.domElement;
    const out = document.createElement("canvas");
    out.width = width;
    out.height = Math.round((src.height / src.width) * width);
    const ctx = out.getContext("2d")!;
    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(src, 0, 0, out.width, out.height);
    (window as unknown as Record<string, unknown>).__n2sLastSnap = out.toDataURL("image/jpeg", 0.82);
    (window as unknown as Record<string, unknown>).__n2sSnapChapter = film.chapter;
  }, 2);
  return null;
}

/**
 * Get every shader ready before the first frame, without blocking the page.
 *
 * Without this, the first frame compiled every program synchronously (a ~1 s
 * freeze during the intro), and the crystal mark, hidden until the shards
 * assemble, compiled its glass shader the moment it first appeared. That froze
 * the page for ~0.8 s halfway down the scroll.
 *
 * 1. Compile in parallel, off the main thread (KHR_parallel_shader_compile
 *    via three's compileAsync). Twice: drei's MeshTransmissionMaterial adds
 *    USE_TRANSMISSION to its defines inside onBeforeCompile, which changes
 *    three's program cache key, so the program it really draws with is a
 *    second one.
 * 2. Draw everything once, glass included, into a 1x1 target in the same
 *    format the composer renders the scene into (half float, 4x MSAA).
 *    Drivers finish compiling at first draw, per target format (pipeline
 *    state), and that was most of the freeze. Then wait on a GPU fence,
 *    polled without blocking, so the main thread never waits for it.
 *
 * The post-processing passes (bloom, finish) get the same treatment: their
 * materials are collected from the composer and compiled for both on-screen
 * and offscreen use, then drawn once.
 *
 * The canvas stays still (frameloop "never") until this is done: the intro
 * starts a moment later instead of stuttering.
 */
const COMPOSER_SAMPLES = 4;

type Composer = { passes: unknown[] };

/** Every material the composer's passes own, nested effects included. */
function passMaterials(passes: unknown[]): THREE.Material[] {
  const found = new Set<THREE.Material>();
  const seen = new Set<object>();
  const visit = (o: unknown, depth: number) => {
    if (!o || typeof o !== "object" || seen.has(o) || depth > 5) return;
    seen.add(o);
    const r = o as Record<string, unknown>;
    if (r.isMaterial) return void found.add(o as THREE.Material);
    if (r.isTexture || r.isRenderTarget || r.isCamera || r.isBufferGeometry) return;
    // A pass's fullscreen quad: only its material matters (never walk into
    // the film's scene, which the render pass also holds).
    if (r.isObject3D) return visit(r.material, depth + 1);
    for (const v of Object.values(r)) visit(v, depth + 1);
  };
  for (const p of passes) visit(p, 0);
  return [...found];
}

function ShaderWarmup({
  onReady,
  composer,
}: {
  onReady: () => void;
  composer: { current: Composer | null };
}) {
  const { gl, scene, camera } = useThree();
  useEffect(() => {
    let done = false;
    let poll = 0;
    const finish = () => {
      if (done) return;
      done = true;
      window.clearTimeout(poll);
      onReady();
    };
    const target = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: COMPOSER_SAMPLES,
    });
    const intoTarget = <T,>(fn: () => T): T => {
      const previous = gl.getRenderTarget();
      try {
        gl.setRenderTarget(target);
        return fn();
      } finally {
        gl.setRenderTarget(previous);
      }
    };
    const compile = () => intoTarget(() => gl.compileAsync(scene, camera));

    // The composer's materials, on fullscreen quads in a scene of their own.
    const post = new THREE.Scene();
    const quad = new THREE.PlaneGeometry(2, 2);
    const postTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    const compilePost = async () => {
      const materials = passMaterials(composer.current?.passes ?? []);
      for (const m of materials) {
        const q = new THREE.Mesh(quad, m);
        q.frustumCulled = false;
        post.add(q);
      }
      if (!materials.length) return;
      // On screen (the last pass) and offscreen (every other) are different
      // programs; compile both, in parallel.
      await Promise.all([gl.compileAsync(post, camera), intoTarget(() => gl.compileAsync(post, camera))]);
      const previous = gl.getRenderTarget();
      try {
        gl.setRenderTarget(postTarget);
        gl.render(post, camera);
      } finally {
        gl.setRenderTarget(previous);
      }
    };

    // Draw every mesh once, including the ones the film keeps hidden for now.
    const drawOnce = () => {
      const restore: (() => void)[] = [];
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        const { visible, frustumCulled } = mesh;
        mesh.visible = true;
        mesh.frustumCulled = false;
        restore.push(() => Object.assign(mesh, { visible, frustumCulled }));
        for (const m of ([] as THREE.Material[]).concat(mesh.material)) {
          const v = m.visible;
          m.visible = true;
          restore.push(() => (m.visible = v));
        }
      });
      try {
        intoTarget(() => gl.render(scene, camera));
      } finally {
        restore.forEach((r) => r());
      }
    };

    const waitForGpu = () => {
      const ctx = gl.getContext();
      if (!("fenceSync" in ctx)) return finish();
      const sync = ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) return finish();
      ctx.flush();
      const check = () => {
        if (done) return ctx.deleteSync(sync);
        if (ctx.getSyncParameter(sync, ctx.SYNC_STATUS) === ctx.SIGNALED) {
          ctx.deleteSync(sync);
          finish();
        } else poll = window.setTimeout(check, 16);
      };
      check();
    };

    Promise.resolve()
      .then(compile)
      .then(compile)
      .then(drawOnce)
      .then(compilePost)
      .then(waitForGpu)
      // Any failure: fall through, and the first frame compiles as it always did.
      .catch(finish)
      .finally(() =>
        window.setTimeout(() => {
          target.dispose();
          postTarget.dispose();
          quad.dispose();
          post.clear();
        }, 0),
      );
    // Never hold the film back for long, whatever the driver does.
    const failsafe = window.setTimeout(finish, 5000);
    return () => {
      window.clearTimeout(failsafe);
      window.clearTimeout(poll);
    };
  }, [gl, scene, camera, onReady, composer]);
  return null;
}

export function FilmCanvas() {
  const [reduced, setReduced] = useState<boolean | null>(null);
  const [warm, setWarm] = useState(false);
  const onWarm = useCallback(() => setWarm(true), []);
  const composer = useRef<Composer | null>(null);
  useEffect(() => {
    // The scene's heavy setup in a task of its own, then mount the scene in
    // the next one: two shorter tasks instead of one long one.
    const id = window.setTimeout(() => {
      prepareShards();
      setReduced(prefersReducedMotion());
    }, 0);
    return () => window.clearTimeout(id);
  }, []);
  if (reduced === null) return null;

  return (
    <CatchErrors>
      <Canvas
        // Held at "never" until the shaders are compiled, then runs as before.
        frameloop={warm ? "always" : "never"}
        onCreated={({ gl }) => {
          // The synchronous link-status query on every new program is a debug
          // aid; in production it only adds main-thread stalls.
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
        }}
        camera={{ position: [0, 0.6, 55], fov: 38 }}
        dpr={[1, 1.5]}
        // flat: tone mapping happens once, in the AgX pass at the end.
        flat
        gl={{ antialias: false, powerPreference: "high-performance" }}
      >
        {/* Depth fog in the void colour: far debris sinks into the dark,
            so near tiles read in front of it. */}
        <fog attach="fog" args={["#020306", 12, 34]} />
        <Backdrop />
        <ambientLight intensity={0.15} />
        <directionalLight position={[4, 6, 5]} intensity={1.2} color="#f4f6fa" />
        <directionalLight position={[-6, -2, -4]} intensity={0.6} color="#f0d9a8" />

        {/* Procedural studio lighting — no downloaded HDR. The strips are what
            the polished tiles reflect, which is where the look comes from. */}
        <Environment resolution={256} frames={1}>
          <Lightformer form="rect" intensity={3} position={[0, 5, -3]} scale={[10, 1.2, 1]} color="#f4f6fa" />
          <Lightformer form="rect" intensity={2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[8, 0.6, 1]} color="#f0d9a8" />
          <Lightformer form="rect" intensity={1.5} position={[6, -1, 1]} rotation-y={-Math.PI / 2} scale={[8, 0.8, 1]} color="#b9c0cc" />
          <Lightformer form="ring" intensity={1.2} position={[0, 0, 6]} scale={3} color="#f4f6fa" />
        </Environment>

        <FilmCamera reducedMotion={reduced} />
        <Shards reducedMotion={reduced} />

        {/* Film finish: highlights roll off (AgX) instead of clipping,
            glints bloom softly, a whisper of grain stops banding in the
            gradients, and a light vignette holds the eye in frame. */}
        <EffectComposer ref={composer as never} multisampling={COMPOSER_SAMPLES}>
          <Bloom intensity={0.45} luminanceThreshold={0.9} luminanceSmoothing={0.15} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.AGX} />
          <Vignette offset={0.28} darkness={0.7} />
          <Noise opacity={0.028} blendFunction={BlendFunction.SOFT_LIGHT} />
        </EffectComposer>
        {process.env.NODE_ENV !== "production" && <DevSnapshot />}
        {!warm && <ShaderWarmup onReady={onWarm} composer={composer} />}
      </Canvas>
    </CatchErrors>
  );
}
