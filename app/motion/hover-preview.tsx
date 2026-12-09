"use client";

import { useEffect, useRef, useState } from "react";
import { ViewTransition } from "react";
import { morphName } from "./iris-data";
import type { Project } from "./projects";

/**
 * A floating preview that follows the cursor (round 8: the problem index and
 * the sentence menu). Hovering any element with data-preview="<slug>" opens
 * that project's screenshot in an R1-style iris, or its summary when the
 * repo has no screenshot. One fixed element, moved by transform in a rAF
 * loop that stops when idle. While open it carries the project's morph
 * name, so clicking morphs the preview into /motion/[slug]'s hero.
 * Mouse only; reduced motion: no lerp.
 */
export function HoverPreview({ projects }: { projects: Project[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia("(pointer: fine)").matches) return;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t = { x: 0, y: 0 };
    const p = { x: 0, y: 0 };
    let raf = 0;
    let last = 0;
    let current: string | null = null;
    const place = () => {
      el.style.transform = `translate3d(${p.x + 28}px, ${p.y - 120}px, 0)`;
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      const k = 1 - Math.exp(-dt / 90);
      p.x += (t.x - p.x) * k;
      p.y += (t.y - p.y) * k;
      place();
      if (Math.abs(t.x - p.x) + Math.abs(t.y - p.y) > 0.1) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        last = 0;
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const slug = (e.target as Element).closest<HTMLElement>("[data-preview]")?.dataset.preview ?? null;
      if (slug !== current) {
        if (!current && slug) {
          // Opening: start from the pointer, no slide-in from the last spot.
          p.x = e.clientX;
          p.y = e.clientY;
        }
        current = slug;
        setActive(slug);
      }
      t.x = e.clientX;
      t.y = e.clientY;
      if (instant) {
        p.x = t.x;
        p.y = t.y;
        place();
      } else if (!raf) raf = requestAnimationFrame(tick);
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
    };
  }, []);

  const p = projects.find((x) => x.slug === active);
  const body = (
    <div className="mo-preview-box">
      {p?.shot ? (
        /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
        <img src={p.shot.src} alt="" width={p.shot.width} height={p.shot.height} className="h-full w-full object-cover object-top" />
      ) : p ? (
        <p className="p-5 text-sm leading-relaxed">{p.summary}</p>
      ) : null}
    </div>
  );

  return (
    <div ref={ref} className="mo-preview" data-open={p ? "" : undefined} aria-hidden="true">
      {p ? (
        <ViewTransition name={morphName(p.slug)} share="morph" default="none">
          {body}
        </ViewTransition>
      ) : (
        body
      )}
    </div>
  );
}
