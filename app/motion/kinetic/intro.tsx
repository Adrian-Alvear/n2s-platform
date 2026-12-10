"use client";

import { useEffect, useRef } from "react";
import type { Project } from "../projects";
import { assembleAt, cameraAt, END, type Kind, maskAt, STRIPS } from "./intro-timeline";

/**
 * K8–K10's media (round 12): one project introduced in ~2–3 s, replayed on
 * every switch (keyed by project). The image box always fits the whole
 * screenshot at its own aspect ratio (no edge is cropped). One rAF loop,
 * only while on screen, idle once settled. Reduced motion: the final frame.
 * Projects with no screenshot get the same move on their stack line.
 * Text: the shot's own caption (K8) and the stack, from lib/work-data.ts.
 */
export function ProjectIntro({ project: p, kind }: { project: Project; kind: Kind }) {
  const root = useRef<HTMLDivElement>(null);
  const shot = p.shot;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const end = END[kind];
    const q = <T extends HTMLElement>(k: string) => el.querySelector<T>(`[data-k="${k}"]`);
    const box = q("box")!;
    const full = q("full");
    const caption = q("caption");
    const parts = Array.from(el.querySelectorAll<HTMLElement>("[data-piece]"));
    const marks = q("marks");
    const name = q("name");
    const aspect = shot ? shot.width / shot.height : 4 / 3;
    let bw = 1;
    let bh = 1;
    let t = reduced ? end : 0;
    let raf = 0;
    let last = 0;
    let visible = false;
    // Decode the screenshot first, so the first moving frame doesn't pay
    // for it (the camera's 1.9x zoom made that a long task).
    let decoded = false;
    const start = () => {
      if (visible && decoded && t < end && !raf) raf = requestAnimationFrame(tick);
    };

    const layout = (w: number, h: number) => {
      const pad = w * 0.05;
      const capH = kind === "assemble" && shot?.caption ? h * 0.13 : 0;
      const aw = w - 2 * pad;
      const ah = h - 2 * pad - capH;
      bw = Math.min(aw, ah * aspect);
      bh = bw / aspect;
      Object.assign(box.style, {
        width: `${bw}px`,
        height: `${bh}px`,
        left: `${(w - bw) / 2}px`,
        top: `${pad + (ah - bh) / 2}px`,
      });
      if (caption) caption.style.top = `${pad + (ah + bh) / 2 + h * 0.03}px`;
      if (kind === "assemble" && shot)
        parts.forEach((s, i) => {
          Object.assign(s.style, {
            width: `${bw / STRIPS + 0.5}px`,
            left: `${(i * bw) / STRIPS}px`,
            backgroundSize: `${bw}px ${bh}px`,
            backgroundPosition: `${(-i * bw) / STRIPS}px 0`,
          });
        });
      if (name) name.style.fontSize = `${Math.min(bh * 0.42, bw / Math.max(3, p.title.length * 0.58))}px`;
    };

    const apply = () => {
      if (kind === "assemble") {
        const f = assembleAt(t, parts.length);
        f.pieces.forEach((v, i) => {
          const s = parts[i]!;
          s.style.opacity = f.done && shot ? "0" : v.o.toFixed(3);
          s.style.transform = `perspective(900px) translateY(${(v.ty * bh).toFixed(1)}px) rotateX(${v.rx.toFixed(2)}deg)`;
        });
        if (full) full.style.opacity = f.done ? "1" : "0";
        if (caption) caption.style.opacity = f.caption.toFixed(3);
      } else if (kind === "camera") {
        const f = cameraAt(t);
        const tx = Math.min(0, Math.max(bw * (1 - f.s), bw / 2 - f.fx * bw * f.s));
        const ty = Math.min(0, Math.max(bh * (1 - f.s), bh / 2 - f.fy * bh * f.s));
        full!.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) scale(${f.s.toFixed(4)})`;
        box.style.opacity = f.box.toFixed(3);
        marks!.style.opacity = f.marks.toFixed(3);
      } else {
        const f = maskAt(t);
        name!.style.opacity = f.name.toFixed(3);
        name!.style.transform = `scale(${f.nameScale.toFixed(4)})`;
        full!.style.clipPath = f.radius >= 75 ? "none" : `circle(${f.radius.toFixed(2)}% at 50% 50%)`;
      }
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      t = Math.min(end, t + dt);
      apply();
      raf = t < end && visible ? requestAnimationFrame(tick) : 0;
      if (!raf) last = 0;
    };
    const ro = new ResizeObserver(([e]) => {
      layout(e!.contentRect.width, e!.contentRect.height);
      apply();
    });
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      start();
    });
    io.observe(el);
    const imgEl = el.querySelector("img");
    void (imgEl ? imgEl.decode().catch(() => {}) : Promise.resolve()).then(() => {
      decoded = true;
      start();
    });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, [kind, shot, p.title]);

  const stackLine = p.stack.join(" · ");
  const img = shot && (
    /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
    <img src={shot.src} alt={shot.alt} width={shot.width} height={shot.height} className="mo-intro-img" decoding="async" />
  );

  return (
    <div ref={root} className="mo-k6-stage mo-intro absolute" data-kind={kind}>
      <div data-k="box" className="mo-intro-box">
        {kind === "assemble" &&
          (shot ? (
            <>
              {Array.from({ length: STRIPS }, (_, i) => (
                <span
                  key={i}
                  data-piece=""
                  className="mo-intro-strip"
                  style={{ backgroundImage: `url(${shot.src})` }}
                />
              ))}
              <div data-k="full" className="mo-intro-full">{img}</div>
            </>
          ) : (
            <div className="mo-intro-chips">
              {p.stack.map((s) => (
                <span key={s} data-piece="" className="mo-intro-chip">
                  {s}
                </span>
              ))}
            </div>
          ))}

        {kind === "camera" && (
          <>
            <div data-k="full" className="mo-intro-full mo-intro-cam">
              {img ?? <p className="mo-intro-stackbig">{stackLine}</p>}
            </div>
            <div data-k="marks" className="mo-intro-marks" aria-hidden="true">
              <i /> <i /> <i /> <i />
            </div>
          </>
        )}

        {kind === "mask" && (
          <>
            <div data-k="full" className="mo-intro-full" style={{ clipPath: "circle(0% at 50% 50%)" }}>
              {img ?? <p className="mo-intro-stackbig">{stackLine}</p>}
            </div>
            <div
              data-k="name"
              aria-hidden="true"
              className="mo-intro-name font-display"
              data-shot={shot ? "" : undefined}
              style={shot ? { backgroundImage: `url(${shot.src})` } : undefined}
            >
              {p.title}
            </div>
          </>
        )}
      </div>

      {kind === "assemble" && shot?.caption && (
        <p data-k="caption" className="mo-intro-caption text-sm text-muted">
          {shot.caption}
        </p>
      )}
    </div>
  );
}
