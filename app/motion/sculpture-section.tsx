"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { whenScrollIdle } from "./scroll-idle";

/**
 * Round 4 — a 3D accent: an abstract sculpture (S1 ribbon, S2 slabs, S3
 * blob) tilting toward the cursor and turning with scroll. Not the N2S
 * mark: the logo is undecided (round 4b). Materials and combos (round 5)
 * are listed in FINISHES; how each is built is in sculpture-canvas.tsx.
 *
 * three.js and fiber are not in /motion's first load: the canvas module is
 * imported once this section comes within 1.5 viewports and the page has
 * stopped scrolling for a moment (scroll-idle.ts), so parsing and setup
 * neither land mid-scroll nor, usually, after the section is in view.
 */
const SculptureCanvas = dynamic(() => import("./sculpture-canvas"), {
  ssr: false,
});

export type Finish =
  | "clay"
  | "glass"
  | "pearl"
  | "chrome"
  | "irid"
  | "particles"
  | "chromeGrain"
  | "particlesClay";
export type Shape = "ribbon" | "slabs" | "blob";

/** Round 5 verdict (Adrian): all eight are kept, as a toolbox to pick from
 *  per page. Guard-rail: one 3D piece on screen at a time.
 *
 *  Materials and combos, with a perf tag. Measured on a production build
 *  (desktop, real GPU; phone 390 px at 4x CPU throttle): every option had
 *  0 long tasks while scrolling and held 60 fps while the cursor moved the
 *  object, because all programs compile in scroll pauses. The tag ranks
 *  per-frame GPU cost from the shader: "light" = Lambert / Phong / matcap
 *  class; "medium" = the Physical iridescence shader or 12k blended points.
 *  Numbers are in the round-5 commit message. */
const FINISHES: { id: Finish; label: string; perf: string }[] = [
  { id: "clay", label: "D1 Clay", perf: "light" },
  { id: "glass", label: "D2 Glass", perf: "light" },
  { id: "pearl", label: "M3 Pearl", perf: "light" },
  { id: "chrome", label: "M4 Chrome", perf: "light" },
  { id: "irid", label: "M5 Iridescent", perf: "medium" },
  { id: "particles", label: "M6 Particles", perf: "medium" },
  { id: "chromeGrain", label: "C1 Chrome + grain", perf: "light" },
  { id: "particlesClay", label: "C2 Particles → clay", perf: "medium" },
];
export type Theme = "dark" | "light";

function subscribeLook(cb: () => void) {
  const main = document.querySelector(".mo-bench");
  if (!main) return () => {};
  const mo = new MutationObserver(cb);
  mo.observe(main, { attributes: true, attributeFilter: ["data-look"] });
  return () => mo.disconnect();
}
const lookSnapshot = (): Theme =>
  document.querySelector<HTMLElement>(".mo-bench")?.dataset.look === "l2"
    ? "light"
    : "dark";

/**
 * The lazy 3D stage on its own: one canvas, loaded near the viewport and at
 * a scroll pause, faded in after its first frame. Used by the bench section
 * below and by /motion/sculptures (round 8), which drives shape and finish
 * per project, so there is still only ever one canvas.
 */
export function SculptureStage({
  shape,
  finish,
  className,
}: {
  shape: Shape;
  finish: Finish;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const theme = useSyncExternalStore(
    subscribeLook,
    lookSnapshot,
    () => "dark" as Theme,
  );

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let cancel = () => {};
    const io = new IntersectionObserver(
      ([e]) => {
        if (e?.isIntersecting) {
          io.disconnect();
          cancel = whenScrollIdle(() => setNear(true));
        }
      },
      { rootMargin: "150% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancel();
    };
  }, []);

  return (
    <div
      ref={ref}
      className={`mo-sculpture relative ${className ?? "h-[70vh] min-h-[420px]"}`}
      data-ready={ready ? "" : undefined}
    >
      {near && (
        <SculptureCanvas
          shape={shape}
          finish={finish}
          theme={theme}
          onReady={() => setReady(true)}
        />
      )}
    </div>
  );
}

export function SculptureSection() {
  const [finish, setFinish] = useState<Finish>("clay");
  const [shape, setShape] = useState<Shape>("ribbon");

  return (
    <section className="border-t border-current/15 py-24">
      <div className="mb-10 flex flex-wrap items-center justify-between gap-4">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          D — an abstract sculpture: tilts toward the cursor, turns as you
          scroll.
        </p>
        <div className="flex flex-wrap gap-3">
          <div
            role="group"
            aria-label="Shape"
            className="mo-switch flex gap-1 rounded-full px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase"
          >
            {(
              [
                ["ribbon", "S1"],
                ["slabs", "S2"],
                ["blob", "S3"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={shape === id}
                onClick={() => setShape(id)}
                className="mo-switch-btn rounded-full px-3 py-1.5"
              >
                {label}
              </button>
            ))}
          </div>
          <div
            role="group"
            aria-label="Material"
            className="mo-switch flex flex-wrap gap-1 rounded-3xl px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase"
          >
            {FINISHES.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={finish === f.id}
                onClick={() => setFinish(f.id)}
                className="mo-switch-btn rounded-full px-3 py-1.5"
              >
                {f.label}
                <span className="ml-1.5 text-[0.6rem] tracking-normal normal-case opacity-70">
                  {f.perf}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <SculptureStage shape={shape} finish={finish} />
    </section>
  );
}
