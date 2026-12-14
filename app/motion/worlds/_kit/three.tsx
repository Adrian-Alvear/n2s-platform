"use client";

import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { PROJECTS, type Project } from "../../projects";
import { SignatureStage } from "../../kinetic/signature";
import { atRest, type Rig } from "./rig";
import type { SceneTier } from "./shell";
import { FIRST_PROJECT, STOPS } from "./stops";

export const FONT_LIGHT = "/models/worlds/inter-tight-300.ttf";
export const FONT_MEDIUM = "/models/worlds/inter-tight-500.ttf";

/**
 * Warm every program before the first visible frame (the repo's rule: glass
 * and reflector shaders froze the page when they compiled on first draw),
 * then two frames, then tell the shell to lift the cover and start the intro.
 */
export function Warm({ onReady, wait = true }: { onReady: () => void; wait?: boolean }) {
  const { gl, scene, camera } = useThree();
  const done = useRef(false);
  useEffect(() => {
    if (!wait || done.current) return;
    let dead = false;
    void gl.compileAsync(scene, camera).then(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (dead || done.current) return;
          done.current = true;
          onReady();
        }),
      );
    });
    return () => {
      dead = true;
    };
  }, [gl, scene, camera, onReady, wait]);
  return null;
}

/** Bloom that catches only what is brighter than white: the screens. */
export function Post({ tier, intensity = 0.7 }: { tier: SceneTier; intensity?: number }) {
  if (tier === "low") return null;
  return (
    <EffectComposer multisampling={tier === "high" ? 4 : 0} enableNormalPass={false}>
      <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={intensity} radius={0.7} />
    </EffectComposer>
  );
}

function fontFamily() {
  return (
    getComputedStyle(document.querySelector(".mo-bench") ?? document.body).getPropertyValue("--mo-grotesk").trim() ||
    "system-ui"
  );
}

function wrap(g: CanvasRenderingContext2D, text: string, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const w of text.split(" ")) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > width && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

/** A project with no screenshot: its name and summary set as type, 4:3. */
function plate(p: Project, accent: string) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 768;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(512, 0, 0, 512, 0, 900);
  grd.addColorStop(0, "#1b1c20");
  grd.addColorStop(1, "#0b0c0e");
  g.fillStyle = grd;
  g.fillRect(0, 0, c.width, c.height);
  const fam = fontFamily();
  g.fillStyle = accent;
  g.font = "500 22px ui-monospace, monospace";
  g.fillText(p.stack.slice(0, 3).join(" · ").toUpperCase(), 72, 110);
  g.fillStyle = "#ece8df";
  g.font = `300 96px ${fam}`;
  g.fillText(p.title, 66, 230);
  g.fillStyle = "#a39e93";
  g.font = `400 32px ${fam}`;
  wrap(g, p.summary, 860).forEach((l, i) => g.fillText(l, 72, 320 + i * 46));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A screenshot, whole (never cropped), centred on a dark 4:3 screen. */
function framed(img: HTMLImageElement) {
  const c = document.createElement("canvas");
  c.width = 1280;
  c.height = 960;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0b0c0e";
  g.fillRect(0, 0, c.width, c.height);
  const pad = 56;
  const k = Math.min((c.width - pad * 2) / img.width, (c.height - pad * 2) / img.height);
  const w = img.width * k;
  const h = img.height * k;
  g.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * One 4:3 texture per project, in PROJECTS order: its first screenshot, or a
 * name plate. Screenshots load in the background; plates stand in until then.
 */
export function useProjectTextures(accent: string) {
  const plates = useMemo(() => PROJECTS.map((p) => plate(p, accent)), [accent]);
  const [loaded, setLoaded] = useState<(THREE.Texture | null)[]>(() => PROJECTS.map(() => null));
  useEffect(() => {
    let dead = false;
    PROJECTS.forEach((p, i) => {
      if (!p.shot) return;
      const img = new Image();
      img.decoding = "async";
      img.src = p.shot.src;
      void img.decode().then(() => {
        if (dead) return;
        setLoaded((l) => l.map((x, k) => (k === i ? framed(img) : x)));
      });
    });
    return () => {
      dead = true;
    };
  }, []);
  return PROJECTS.map((_, i) => loaded[i] ?? plates[i]!);
}

/** Aspect (w/h) of what a project's screen shows. */
export const shotAspect = (p: Project) => (p.shot ? p.shot.width / p.shot.height : 4 / 3);

/** The project index for a stop, or -1. */
export const projectAt = (stop: number) => (STOPS[stop]?.kind === "project" ? stop - FIRST_PROJECT : -1);

/**
 * The live K15 miniature as real DOM on a screen in the scene (drei Html in
 * transform mode, 720×540 px). It fades in only once the camera rests on a
 * project, and out in 160 ms when it leaves; phones never mount it.
 * `width` is the screen's width in world units.
 */
export function LiveScreen({
  rig,
  index,
  width,
  children,
}: {
  rig: Rig;
  index: number;
  width: number;
  children?: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const proj = projectAt(index);
  const [seen, setSeen] = useState(proj >= 0 ? proj : 0);
  if (proj >= 0 && proj !== seen) setSeen(proj);
  useFrame(() => {
    const on = proj >= 0 && atRest(rig);
    const el = wrap.current;
    if (el && el.hasAttribute("data-off") === on) el.toggleAttribute("data-off", !on);
  });
  return (
    <Html transform distanceFactor={(width / 720) * 400} zIndexRange={[5, 0]} pointerEvents="none">
      <div ref={wrap} className="wd-mini-wrap" data-off="">
        <div className="wd-mini">{children ?? <SignatureStage projects={PROJECTS} index={seen} />}</div>
      </div>
    </Html>
  );
}

/** Ease a number toward a target, frame-rate independent. */
export const damp = THREE.MathUtils.damp;
