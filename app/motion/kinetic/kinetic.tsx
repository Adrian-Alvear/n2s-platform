"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Project } from "../projects";
import { whenScrollIdle } from "../scroll-idle";
import { ProjectIntro } from "./intro";
import { SignatureStage } from "./signature";
import { Stage3D } from "./stage3d";
import { ProjectStory } from "./story";
import { ProjectTheatre } from "./theatre";
import type { Warp } from "./warp";

/**
 * Round 9 concept B (rough): KINETIC, in the Stas Bondar manner. One project
 * at a time: its title runs as a huge marquee across the screen, and its
 * screenshot sits in a WebGL plane that warps into the next one. Projects
 * whose repo has no screenshot get a type-only transition: the plane fades
 * out and the type carries it. Wheel, arrow keys, swipe or the buttons move
 * between projects. Reduced motion: no marquee, no warp, instant swaps.
 *
 * Round 10 (Adrian liked the motion, but the letters covered the preview):
 * three variants, ?v=1/2/3 or the K1/K2/K3 toggle, warp kept in all.
 *  K1 behind: the marquee sits under the screenshot, seen only around it.
 *  K2 quiet: over the image, but as thin outlined type.
 *  K3 in motion only: the marquee runs during the warp, then slides off and
 *     a static title settles beside the image.
 *  K4 (default, round 10 follow-up): K3's sweep in front during the warp,
 *     and at rest the marquee runs whole in its own band below a smaller
 *     screenshot, never over it. Phone: image, then band.
 *  K5 (default, round 10c; the marquee is out in every placement): no
 *     looping type at all. A large screenshot, the name written once and
 *     big beside it (never on it), number and summary small. On a switch the
 *     image warps, the old name's letters drop out and the new one rises in
 *     letter by letter (the V1 entrance).
 *  K6 (default, round 11): K5's layout, but the media is the project
 *     assembling as a short theatre sequence (./theatre.tsx), replayed on
 *     every switch, ending on its screenshot. No WebGL warp in K6.
 *  K7 (default, round 11b): the media tells the project as a story in
 *     readable beats (./story.tsx), the screenshot growing in as one of
 *     them; click to skip. The project block sits middle-left, with its own
 *     Prev / Next / Open.
 *     Round 12 verdict: K7's layout kept, its story animation dropped.
 *  K8–K10 (round 12; K8 the default): K7's layout, with three short intros
 *     for the media (./intro.tsx): K8 assemble (strips fold in and lock),
 *     K9 camera (push-in and pan, then the full frame), K10 mask (the image
 *     through the name, then a circle opens it). Whole image, never cropped.
 *  K11–K14 (round 13; K11 the default): K7's layout, with 3D intros in one
 *     shared, lazily loaded Canvas (./stage3d.tsx, ./scene3d/): K11 desk,
 *     K12 car, K13 spaceship, K14 assemble. The screenshot (or name + stack)
 *     ends readable on a screen in the scene.
 *  Round 14: K14 (the default) and K12 rebuilt to feel premium: clay
 *     materials, springs, a camera dolly, a screen that powers on and takes
 *     an image or (next round) a video.
 *  Round 15: K15 (the default) "signature stage", a DOM/SVG miniature of
 *     each app (./signature.tsx); K16 "one film", one WebGL plane with a
 *     shared grain/scanline look, negative-to-colour develop, a noise + bend
 *     transition and a Bayer dither that resolves on hover; K17 "fog dive",
 *     framed screens along Z in fog, the camera dives to the next.
 */
const VARIANTS = ["15", "16", "17", "14", "12", "11", "13", "8", "9", "10", "7", "6", "5", "4", "1", "2", "3"] as const;
const SCENE = { "11": "desk", "12": "car", "13": "ship", "14": "assemble", "16": "film", "17": "fog" } as const;
const INTRO = { "8": "assemble", "9": "camera", "10": "mask" } as const;

/** One name split into letters for the K5 drop-out / rise-in. */
function Letters({ text, mode }: { text: string; mode: "in" | "out" }) {
  const words = text.split(" ");
  const count = text.replace(/ /g, "").length;
  const step = 400 / Math.max(count - 1, 1);
  let n = 0;
  return (
    <span
      aria-hidden="true"
      className={`mo-k5-name mo-k5-${mode}`}
      style={{ "--step": `${step.toFixed(1)}ms` } as React.CSSProperties}
    >
      {words.map((w, wi) => (
        <Fragment key={wi}>
          <span className="whitespace-nowrap">
            {[...w].map((ch, c) => (
              <span key={c} className="mo-k5-l" style={{ "--i": n++ } as React.CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
type Variant = (typeof VARIANTS)[number];

/** Phones (narrow or touch) get K8's 2D intro instead of the 3D scenes: at
 *  a 4× CPU slowdown the 3D added ~540 ms of long tasks to the load. */
const PHONE = "(max-width: 767px), (pointer: coarse)";
const subscribePhone = (cb: () => void) => {
  const m = matchMedia(PHONE);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
const isPhone = () => matchMedia(PHONE).matches;
export function Kinetic({ projects }: { projects: Project[] }) {
  const [i, setI] = useState(0);
  const [prev, setPrev] = useState(-1);
  const [ready, setReady] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const warp = useRef<Warp | null>(null);
  const at = useRef(0);
  const section = useRef<HTMLElement>(null);
  const settle = useRef(0);
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const q = params.get("v");
  const v: Variant = VARIANTS.includes(q as Variant) ? (q as Variant) : "15";
  /** Only K1–K5 use the WebGL warp; the others never load it (round 13),
   *  so a 3D variant has exactly one WebGL context. */
  const usesWarp = ["1", "2", "3", "4", "5"].includes(v);
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const force3d = params.get("3d") === "1";

  useEffect(() => {
    const el = canvas.current;
    if (!el || !usesWarp) return;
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
  }, [projects, usesWarp]);

  const go = useCallback(
    (dir: 1 | -1) => {
      const prev = at.current;
      const next = (prev + dir + projects.length) % projects.length;
      at.current = next;
      setPrev(prev);
      setI(next);
      const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
      // K3: the big type runs only while the transition plays.
      const el = section.current;
      if (el && !reduced) {
        el.dataset.moving = "";
        clearTimeout(settle.current);
        settle.current = window.setTimeout(() => delete el.dataset.moving, 1250);
      }
      if (projects[next]?.shot && ["1", "2", "3", "4", "5"].includes(v))
        void warp.current?.show(next, !reduced && !!projects[prev]?.shot);
    },
    [projects, v],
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

  const toggle = (
    <div
      role="group"
      aria-label="Kinetic variant"
      className="mo-switch flex flex-wrap gap-1 rounded-3xl px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase"
    >
      {VARIANTS.map((k) => (
        <button
          key={k}
          type="button"
          aria-pressed={v === k}
          onClick={() => router.replace(`${pathname}?v=${k}`, { scroll: false })}
          className="mo-switch-btn rounded-full px-3 py-1"
        >
          K{k}
        </button>
      ))}
    </div>
  );
  const p = projects[i]!;
  /** K7's layout (round 11b) carries its own Prev / Next / Open. */
  const blockNav = ["7", "8", "9", "10", "11", "12", "13", "14", "15", "16", "17"].includes(v);
  const nav = (
    <>
      <button type="button" onClick={() => go(-1)} className="mo-switch rounded-full px-4 py-2">
        Prev
      </button>
      <button type="button" onClick={() => go(1)} className="mo-switch rounded-full px-4 py-2">
        Next
      </button>
      <Link href={`/motion/${p.slug}`} data-cursor-label={p.title} className="mo-switch rounded-full px-4 py-2">
        Open
      </Link>
    </>
  );
  const run = Array.from({ length: 4 }, () => p.title);

  return (
    <section
      ref={section}
      className="mo-kin fixed inset-0 z-10 overflow-hidden"
      data-v={v}
      data-blank={p.shot ? undefined : ""}
    >
      <div className="absolute top-20 right-4 z-20 hidden md:block">{toggle}</div>
      <h2
        key={`s-${p.slug}`}
        className="mo-kin-side font-display absolute top-1/2 left-6 hidden w-[19vw] -translate-y-1/2 text-[3.6vw] leading-[1.02] tracking-[-0.03em] md:left-10"
      >
        {p.title}
      </h2>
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

      <div key={`b-${p.slug}`} className="mo-kin-band pointer-events-none absolute inset-x-0 hidden overflow-hidden" aria-hidden="true">
        <div className="mo-marquee font-display leading-[1.1] tracking-[-0.04em] whitespace-nowrap">
          {[...run, ...run].map((t, k) => (
            <span key={k} className="pr-[0.35em]">
              {t}
            </span>
          ))}
        </div>
      </div>

      {v === "6" && <ProjectTheatre key={p.slug} project={p} />}
      {v === "7" && <ProjectStory key={p.slug} project={p} />}
      {v === "15" && <SignatureStage projects={projects} index={i} />}
      {(v === "11" || v === "12" || v === "13" || v === "14" || v === "16" || v === "17") &&
        (phone && !force3d ? (
          <ProjectIntro key={`8-${p.slug}`} project={p} kind="assemble" />
        ) : (
          <Stage3D key="stage3d" project={p} projects={projects} index={i} kind={SCENE[v]} />
        ))}
      {(v === "8" || v === "9" || v === "10") && (
        <ProjectIntro key={`${v}-${p.slug}`} project={p} kind={INTRO[v]} />
      )}

      <div className="mo-k5 absolute hidden">
        <p className="font-mono text-xs text-muted">
          {String(i + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
        </p>
        <div>
          <h1
            aria-label={p.title}
            className="font-display grid text-[12vw] leading-[0.95] tracking-[-0.03em] md:text-[min(5.6vw,6rem)]"
          >
            {prev >= 0 && prev !== i && (
              <Letters key={`out-${prev}-${i}`} text={projects[prev]!.title} mode="out" />
            )}
            <Letters key={`in-${i}`} text={p.title} mode="in" />
          </h1>
          <p key={`s-${p.slug}`} className="mo-k5-sum mt-4 max-w-sm text-sm leading-relaxed text-muted">
            {p.summary}
          </p>
        </div>
        {blockNav && (
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase">{nav}</div>
        )}
        {blockNav && <div className="md:hidden">{toggle}</div>}
      </div>

      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-6 p-6 md:p-10">
        <div key={`m-${p.slug}`} className="mo-kin-meta max-w-sm">
          <p className="font-mono text-xs text-muted">
            {String(i + 1).padStart(2, "0")} / {String(projects.length).padStart(2, "0")}
          </p>
          <h1 className="font-display mt-2 text-2xl">{p.title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">{p.summary}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs tracking-[0.2em] uppercase">
          {!blockNav && <div className="md:hidden">{toggle}</div>}
          {!blockNav && nav}
        </div>
      </div>
    </section>
  );
}
