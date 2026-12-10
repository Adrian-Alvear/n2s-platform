"use client";

import { Fragment, useEffect, useRef } from "react";
import type { Project } from "../projects";
import { END, frame, LANE_Y, TRACK } from "./theatre-timeline";

/**
 * K6's media: one project assembling as a short theatre sequence (see
 * ./theatre-timeline.ts). DOM only, transform/opacity. One rAF loop that
 * runs from mount to END and only while the stage is on screen; the player
 * is keyed by project, so switching replays it. Reduced motion: the final
 * still frame, no tweening. All text is the project's own record.
 */
export function ProjectTheatre({ project }: { project: Project }) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    const n = {
      card: q("card"),
      final: q("final"),
      lanes: [0, 1, 2].map((i) => ({
        label: q(`label-${i}`),
        track: q(`track-${i}`),
        bar: q(`bar-${i}`),
        token: q(`token-${i}`),
      })),
    };
    let w = 1;
    let h = 1;
    let t = reduced ? END : 0;
    let raf = 0;
    let last = 0;
    let visible = false;

    const place = (node: HTMLElement, b: { x: number; y: number; o: number; s: number }) => {
      node.style.transform = `translate3d(${(b.x * w).toFixed(1)}px, ${(b.y * h).toFixed(1)}px, 0) scale(${b.s})`;
      node.style.opacity = b.o.toFixed(3);
    };
    const apply = () => {
      const f = frame(t);
      place(n.card, f.card);
      f.lanes.forEach((l, i) => {
        const L = n.lanes[i]!;
        place(L.token, l.token);
        L.label.style.opacity = (l.intro * f.furniture).toFixed(3);
        L.track.style.transform = `scaleX(${l.intro})`;
        L.track.style.opacity = f.furniture.toFixed(3);
        L.bar.style.transform = `scaleX(${l.intro > 0.99 ? l.progress : 0})`;
        L.bar.style.opacity = f.furniture.toFixed(3);
      });
      n.final.style.opacity = f.final.o.toFixed(3);
      n.final.style.transform = `scale(${f.final.s})`;
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t = Math.min(END, t + dt);
      apply();
      raf = t < END && visible ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    const ro = new ResizeObserver(([e]) => {
      w = e!.contentRect.width;
      h = e!.contentRect.height;
      apply();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (visible && t < END && !raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const p = project;
  return (
    <div ref={root} className="mo-k6-stage absolute" aria-hidden="true">
      {[0, 1, 2].map((i) => {
        const y = LANE_Y[i]! * 100;
        const line = { left: `${TRACK.x0 * 100}%`, width: `${(TRACK.x1 - TRACK.x0) * 100}%`, top: `${y}%` };
        return (
          <Fragment key={i}>
            <span data-k={`label-${i}`} className="mo-k6-label" style={{ left: `${TRACK.x0 * 100}%`, top: `${y - 2.5}%` }}>
              {p.built[i] ?? ""}
            </span>
            <span data-k={`track-${i}`} className="mo-k6-hair" style={line} />
            <span data-k={`bar-${i}`} className="mo-k6-bar" style={line} />
            <span data-k={`token-${i}`} className="mo-k6-token" />
          </Fragment>
        );
      })}
      <div data-k="card" className="mo-k6-card">
        <span className="block font-mono text-[0.6rem] tracking-[0.2em] text-muted uppercase">Problem</span>
        <span className="mt-1 block">{p.problemLead}</span>
      </div>
      <div data-k="final" className="mo-k6-final">
        {p.shot ? (
          /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
          <img src={p.shot.src} alt="" width={p.shot.width} height={p.shot.height} className="h-full w-full object-cover object-top" />
        ) : (
          <p className="grid h-full place-items-center px-8 text-center font-mono text-xs tracking-[0.15em] text-muted uppercase">
            {p.stack.join(" · ")}
          </p>
        )}
      </div>
    </div>
  );
}
