"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Project } from "../projects";
import type { Kind3D } from "./scene3d/timeline";

/**
 * K11–K14's stage (round 13): the lazily loaded 3D scene, mounted only
 * while the stage is on screen, revealed after its warm-up. One instance,
 * kept across project and variant switches (the parent does not key it).
 */
const Scene3D = dynamic(() => import("./scene3d/canvas"), { ssr: false });

export function Stage3D({
  project,
  projects,
  index,
  kind,
}: {
  project: Project;
  projects: Project[];
  index: number;
  kind: Kind3D;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOn(!!e?.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="mo-k6-stage mo-3d absolute" data-ready={ready ? "" : undefined} aria-hidden="true">
      {on && <Scene3D project={project} projects={projects} index={index} kind={kind} onReady={onReady} />}
    </div>
  );
}
