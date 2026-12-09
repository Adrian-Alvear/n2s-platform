"use client";

import Link from "next/link";
import { useEffect, useRef, useState, ViewTransition } from "react";
import { titleName } from "../iris-data";
import type { Project } from "../projects";
import { SculptureStage, type Finish, type Shape } from "../sculpture-section";
import { SplitHeading } from "../split-heading";

/**
 * Concept 2 (round 8, rough): a SCULPTURE PER PROJECT. One pinned canvas
 * (the bench's lazy stage, still loaded at a scroll pause); as each
 * project's block crosses the middle of the viewport the stage dips, swaps
 * to that project's shape + material (no new canvas, no recompiling: every
 * program was warmed once) and comes back. Titles enter with V1.
 */
const LOOK: Record<string, { shape: Shape; finish: Finish }> = {
  still: { shape: "blob", finish: "pearl" },
  axa: { shape: "slabs", finish: "chrome" },
  launches: { shape: "ribbon", finish: "particles" },
  "morning-brief": { shape: "blob", finish: "irid" },
  feed: { shape: "ribbon", finish: "glass" },
  keyhints: { shape: "slabs", finish: "clay" },
  "family-dashboard": { shape: "ribbon", finish: "particlesClay" },
};
const FALLBACK = { shape: "ribbon", finish: "clay" } as const;

export function SculptureStory({ projects }: { projects: Project[] }) {
  const [shown, setShown] = useState(0);
  const wrap = useRef<HTMLDivElement>(null);
  const blocks = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    let timer = 0;
    let current = 0;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const i = Number((e.target as HTMLElement).dataset.index);
          if (i === current) continue;
          current = i;
          // Dip, swap, come back: a cheap crossfade on the one canvas.
          wrap.current?.classList.add("mo-stage-swap");
          clearTimeout(timer);
          timer = window.setTimeout(() => {
            setShown(i);
            wrap.current?.classList.remove("mo-stage-swap");
          }, 180);
        }
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    blocks.current.forEach((b) => b && io.observe(b));
    return () => {
      io.disconnect();
      clearTimeout(timer);
    };
  }, []);

  const look = LOOK[projects[shown]?.slug ?? ""] ?? FALLBACK;

  return (
    <div className="grid gap-x-10 md:grid-cols-2">
      <div ref={wrap} className="mo-stage sticky top-0 z-0 h-[45vh] md:order-2 md:h-screen">
        <SculptureStage shape={look.shape} finish={look.finish} className="h-full" />
      </div>
      <div className="md:order-1">
        {projects.map((p, i) => (
          <article
            key={p.slug}
            ref={(el) => {
              blocks.current[i] = el;
            }}
            data-index={i}
            className="flex min-h-[90vh] flex-col justify-center py-16"
          >
            <p className="font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</p>
            <ViewTransition name={titleName(p.slug)} share="morph" default="none">
              <div className="mt-4 w-fit">
                <SplitHeading
                  text={p.title}
                  variant="letters"
                  className="font-display text-5xl leading-[1.05] tracking-[-0.02em] md:text-6xl"
                />
              </div>
            </ViewTransition>
            <p className="mt-6 max-w-md leading-relaxed text-muted">{p.summary}</p>
            <Link
              href={`/motion/${p.slug}`}
              data-cursor-label={p.title}
              className="mt-8 w-fit font-mono text-xs tracking-[0.2em] uppercase underline underline-offset-4"
            >
              Open
            </Link>
          </article>
        ))}
      </div>
    </div>
  );
}
