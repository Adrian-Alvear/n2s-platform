"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Project } from "../projects";
import { whenScrollIdle } from "../scroll-idle";
import type { Warp } from "./warp";

/**
 * Round 9 concept B (rough): KINETIC, in the Stas Bondar manner. One project
 * at a time: its title runs as a huge marquee across the screen, and its
 * screenshot sits in a WebGL plane that warps into the next one. Projects
 * whose repo has no screenshot get a type-only transition: the plane fades
 * out and the type carries it. Wheel, arrow keys, swipe or the buttons move
 * between projects. Reduced motion: no marquee, no warp, instant swaps.
 */
export function Kinetic({ projects }: { projects: Project[] }) {
  const [i, setI] = useState(0);
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const warp = useRef<Warp | null>(null);
  const at = useRef(0);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    let dead = false;
    let made: Warp | null = null;
    const cancel = whenScrollIdle(() => {
      void import("./warp")
        .then((m) => m.createWarp(el, projects.map((p) => p.shot?.src ?? null)))
        .then(async (w) => {
          if (dead) return w.dispose();
          made = w;
          warp.current = w;
          const first = projects.findIndex((p, k) => k >= at.current && p.shot);
          await w.show(first < 0 ? 0 : first, false);
          if (!dead) setReady(true);
        });
    });
    return () => {
      dead = true;
      cancel();
      made?.dispose();
      warp.current = null;
    };
  }, [projects]);

  const go = useCallback(
    (dir: 1 | -1) => {
      const prev = at.current;
      const next = (prev + dir + projects.length) % projects.length;
      at.current = next;
      setI(next);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (projects[next]?.shot)
        void warp.current?.show(next, !reduced && !!projects[prev]?.shot);
    },
    [projects],
  );

  useEffect(() => {
    let lock = 0;
    const step = (dir: 1 | -1) => {
      const now = performance.now();
      if (now < lock) return;
      lock = now + 1000;
      go(dir);
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) > 12) step(e.deltaY > 0 ? 1 : -1);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") step(1);
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") step(-1);
    };
    let y0 = 0;
    const onStart = (e: TouchEvent) => (y0 = e.touches[0]?.clientY ?? 0);
    const onEnd = (e: TouchEvent) => {
      const dy = y0 - (e.changedTouches[0]?.clientY ?? y0);
      if (Math.abs(dy) > 50) step(dy > 0 ? 1 : -1);
    };
    addEventListener("wheel", onWheel, { passive: true });
    addEventListener("keydown", onKey);
    addEventListener("touchstart", onStart, { passive: true });
    addEventListener("touchend", onEnd, { passive: true });
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("touchstart", onStart);
      removeEventListener("touchend", onEnd);
    };
  }, [go]);

  const p = projects[i]!;
  const run = Array.from({ length: 4 }, () => p.title);

  return (
    <section className="mo-kin fixed inset-0 z-10 overflow-hidden" data-blank={p.shot ? undefined : ""}>
      <div
        className="mo-kin-plane absolute top-[38%] left-1/2 md:top-1/2 aspect-[4/3] w-[86vw] -translate-x-1/2 -translate-y-1/2 md:w-[min(54vw,780px)]"
        data-ready={ready ? "" : undefined}
      >
        <canvas ref={canvas} className="h-full w-full rounded-lg" aria-hidden="true" />
      </div>

      <div key={p.slug} className="mo-kin-title pointer-events-none absolute inset-x-0 top-[38%] -translate-y-1/2 md:top-1/2" aria-hidden="true">
        <div className="mo-marquee font-display text-[22vw] leading-none tracking-[-0.04em] whitespace-nowrap md:text-[15vw]">
          {[...run, ...run].map((t, k) => (
            <span key={k} className="pr-[0.35em]">
              {t}
            </span>
          ))}
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-6 p-6 md:p-10">
        <div key={`m-${p.slug}`} className="mo-kin-meta max-w-sm">
          <p className="font-mono text-xs text-muted">
            {String(i + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
          </p>
          <h1 className="font-display mt-2 text-2xl">{p.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{p.summary}</p>
        </div>
        <div className="flex items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase">
          <button type="button" onClick={() => go(-1)} className="mo-switch rounded-full px-4 py-2">
            Prev
          </button>
          <button type="button" onClick={() => go(1)} className="mo-switch rounded-full px-4 py-2">
            Next
          </button>
          <Link href={`/motion/${p.slug}`} data-cursor-label={p.title} className="mo-switch rounded-full px-4 py-2">
            Open
          </Link>
        </div>
      </div>
    </section>
  );
}
