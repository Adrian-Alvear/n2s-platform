"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { Project } from "../../projects";
import type { WorldStop } from "../stops";

/**
 * The premium demos' wrapper. The page underneath is the normal site text
 * (real markup for readers, crawlers and the no-WebGL case). The 3D is one
 * lazy chunk per demo, fetched only once it opens; with no WebGL it never
 * loads and the page stays as it is.
 */
export type SceneProps = { stops: WorldStop[]; projects: Project[]; email: string; start: number; onExit: (i: number) => void };

const Gallery = dynamic(() => import("../gallery/scene"), { ssr: false });
const Glass = dynamic(() => import("../glass/scene"), { ssr: false });

let webgl: boolean | null = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") ?? c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
const noop = () => () => undefined;

/** The stop whose section is on screen (to enter where the reader is). */
function stopInView(stops: WorldStop[]) {
  const mid = window.innerHeight * 0.4;
  let best = 0;
  stops.forEach((s, i) => {
    const el = document.getElementById(s.sectionId);
    if (el && el.getBoundingClientRect().top <= mid) best = i;
  });
  return best;
}

export function PremiumShell({ demo, stops, projects, email, label }: { demo: "gallery" | "glass"; stops: WorldStop[]; projects: Project[]; email: string; label: string }) {
  const gl = useSyncExternalStore(noop, hasWebGL, () => null);
  const [open, setOpen] = useState(true);
  const [start, setStart] = useState(0);

  useEffect(() => {
    if (!open || !gl) return;
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev;
    };
  }, [open, gl]);

  const onExit = useCallback(
    (i: number) => {
      setOpen(false);
      const id = stops[Math.max(0, Math.min(stops.length - 1, i))]?.sectionId;
      requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id ?? "")?.scrollIntoView({ block: "start" })));
    },
    [stops],
  );

  if (!gl) return null;
  const Scene = demo === "gallery" ? Gallery : Glass;
  return open ? (
    <Scene stops={stops} projects={projects} email={email} start={start} onExit={onExit} />
  ) : (
    <button
      type="button"
      className="pm-enter"
      onClick={() => {
        setStart(stopInView(stops));
        setOpen(true);
      }}
    >
      {label}
    </button>
  );
}
