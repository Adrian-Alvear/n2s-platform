"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { whenScrollIdle } from "./scroll-idle";

/**
 * Round 4 — a 3D accent: an abstract sculpture (S1 ribbon, S2 slabs, S3
 * blob) tilting toward the cursor and turning with scroll. Not the N2S
 * mark: the logo is undecided (round 4b). D1 matte clay, D2 cheap glass
 * (env-map refraction, no transmission pass, no post-processing).
 *
 * three.js and fiber are not in /motion's first load: the canvas module is
 * imported once this section comes within 1.5 viewports and the page has
 * stopped scrolling for a moment (scroll-idle.ts), so parsing and setup
 * neither land mid-scroll nor, usually, after the section is in view.
 */
const SculptureCanvas = dynamic(() => import("./sculpture-canvas"), {
  ssr: false,
});

export type Finish = "clay" | "glass";
export type Shape = "ribbon" | "slabs" | "blob";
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

export function SculptureSection() {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [finish, setFinish] = useState<Finish>("clay");
  const [shape, setShape] = useState<Shape>("ribbon");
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
            className="mo-switch flex gap-1 rounded-full px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase"
          >
            {(
              [
                ["clay", "D1 Clay"],
                ["glass", "D2 Glass"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={finish === id}
                onClick={() => setFinish(id)}
                className="mo-switch-btn rounded-full px-3 py-1.5"
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div
        ref={ref}
        className="mo-sculpture relative h-[70vh] min-h-[420px]"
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
    </section>
  );
}
