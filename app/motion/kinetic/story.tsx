"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import type { Project } from "../projects";
import { type Caption, captionAt, END, FINAL, frame, LANE, LANE_Y, STILLS } from "./story-timeline";

/**
 * K7's media: the project as a short story (./story-timeline.ts). DOM only,
 * transform/opacity, captions swapped per beat. One rAF loop from mount to
 * END, only while on screen, idle once settled. Click (or Enter) skips to the
 * settled frame. Keyed by project, so switching retells it. Reduced motion:
 * one still frame per beat, swapped every 4.5 s, no tweening.
 */
const BEATS = ["problem", "built", "how"] as const;
const BEAT_NAME = { problem: "Problem", built: "Built", how: "How it works" } as const;

export function ProjectStory({ project: p }: { project: Project }) {
  const root = useRef<HTMLDivElement>(null);
  const skipRef = useRef<() => void>(() => {});
  const [cap, setCap] = useState<Caption>(() => captionAt(0));

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const q = (k: string) => el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
    const n = {
      image: q("image"),
      caption: q("caption"),
      stack: q("stack"),
      hint: q("hint"),
      lanes: [0, 1, 2].map((i) => ({ track: q(`track-${i}`), bar: q(`bar-${i}`), num: q(`num-${i}`) })),
    };
    let w = 1;
    let h = 1;
    let t = reduced ? STILLS[0]! : 0;
    let raf = 0;
    let last = 0;
    let visible = false;
    let capKey = "";

    const apply = () => {
      const f = frame(t);
      f.lanes.forEach((l, i) => {
        const L = n.lanes[i]!;
        const lane = `translate3d(${(l.dx * w).toFixed(1)}px, 0, 0) scaleX(${l.sx.toFixed(4)})`;
        L.track.style.transform = `${lane} scaleX(${l.intro.toFixed(4)})`;
        L.bar.style.transform = `${lane} scaleX(${l.bar.toFixed(4)})`;
        L.num.style.opacity = (l.intro * f.numbers).toFixed(3);
        if (l.active) L.num.dataset.active = "";
        else delete L.num.dataset.active;
      });
      n.image.style.opacity = f.image.o.toFixed(3);
      n.image.style.transform = `translate3d(${(f.image.dx * w).toFixed(1)}px, ${(f.image.dy * h).toFixed(1)}px, 0) scale(${f.image.s.toFixed(4)})`;
      n.caption.style.opacity = f.caption.toFixed(3);
      n.stack.style.opacity = f.stack.toFixed(3);
      n.hint.style.opacity = f.done ? "0" : "1";
      const c = captionAt(t);
      const key = `${c.beat}-${c.item}`;
      if (key !== capKey) {
        capKey = key;
        setCap(c);
      }
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t = Math.min(END, t + dt);
      apply();
      raf = t < END && visible ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    let timer = 0;
    const stepStill = () => {
      const next = STILLS.find((s) => s > t + 1e-6);
      if (next === undefined) return;
      t = next;
      apply();
      if (t < END) timer = window.setTimeout(stepStill, 4500);
    };
    skipRef.current = () => {
      t = END;
      cancelAnimationFrame(raf);
      raf = 0;
      clearTimeout(timer);
      apply();
    };
    const ro = new ResizeObserver(([e]) => {
      w = e!.contentRect.width;
      h = e!.contentRect.height;
      apply();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      if (!visible || t >= END) return;
      if (reduced) {
        if (!timer) timer = window.setTimeout(stepStill, 4500);
      } else if (!raf) raf = requestAnimationFrame(tick);
    });
    io.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const text =
    cap.beat === "problem" ? p.problemLead : cap.beat === "built" ? (p.built[cap.item] ?? "") : cap.beat === "how" ? p.how : "";
  const label =
    cap.beat === "built" ? `Built · ${String(cap.item + 1).padStart(2, "0")} / 03` : cap.beat === "done" ? "" : BEAT_NAME[cap.beat];

  return (
    <div
      ref={root}
      role="button"
      tabIndex={0}
      aria-label={`${p.title}: skip the story`}
      onClick={() => skipRef.current()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          skipRef.current();
        }
      }}
      className="mo-k6-stage mo-k7-stage absolute"
    >
      <div data-k="caption" className="mo-k7-caption" aria-live="polite">
        {label && (
          <div key={`${cap.beat}-${cap.item}`} className="mo-k7-cap">
            <p className="font-mono text-[0.62rem] tracking-[0.2em] text-muted uppercase">{label}</p>
            <p className="mt-2 leading-snug">{text}</p>
          </div>
        )}
      </div>

      {[0, 1, 2].map((i) => {
        const y = `${LANE_Y[i]! * 100}%`;
        const line = { left: `${LANE.x0 * 100}%`, width: `${(LANE.x1 - LANE.x0) * 100}%`, top: y };
        return (
          <Fragment key={i}>
            <span data-k={`num-${i}`} className="mo-k7-num" style={{ left: `${LANE.x0 * 100}%`, top: y }}>
              {String(i + 1).padStart(2, "0")}
            </span>
            <span data-k={`track-${i}`} className="mo-k6-hair mo-k7-lane" style={line} />
            <span data-k={`bar-${i}`} className="mo-k6-bar mo-k7-lane" style={line} />
          </Fragment>
        );
      })}

      <div
        data-k="image"
        className="mo-k7-image"
        style={{ left: `${FINAL.x * 100}%`, top: `${FINAL.y * 100}%`, width: `${FINAL.w * 100}%`, height: `${FINAL.h * 100}%` }}
      >
        {p.shot ? (
          /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
          <img src={p.shot.src} alt={p.shot.alt} width={p.shot.width} height={p.shot.height} className="h-full w-full object-cover object-top" />
        ) : (
          <p className="grid h-full place-items-center px-[8%] text-center font-mono text-[0.85em] tracking-[0.15em] uppercase">
            {p.stack.join(" · ")}
          </p>
        )}
      </div>

      <p data-k="stack" className="mo-k7-stack font-mono text-[0.6rem] tracking-[0.15em] text-muted uppercase">
        {p.shot ? p.stack.join(" · ") : ""}
      </p>

      <div data-k="hint" className="mo-k7-hint font-mono text-[0.58rem] tracking-[0.18em] text-muted uppercase">
        <span>
          {BEATS.map((b, k) => (
            <span key={b} data-on={cap.beat === b ? "" : undefined} className="mo-k7-beat">
              {k > 0 && " — "}
              {BEAT_NAME[b]}
            </span>
          ))}
        </span>
        <span>Click to skip</span>
      </div>
    </div>
  );
}
