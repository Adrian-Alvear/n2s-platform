"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type ComponentType, type ReactNode, useCallback, useEffect, useState } from "react";
import { detectTier, reducedMotion, type Tier } from "./quality";
import { makeRig, type Rig, setOut, setPointer, setTarget, skipIntro, startIntro } from "./rig";
import { pad, PROJECT_COUNT, type Stop, STOPS } from "./stops";
import "./worlds.css";

export type SceneTier = Exclude<Tier, "poster">;
export type SceneProps = { rig: Rig; tier: SceneTier; index: number; onReady: () => void; go: (i: number) => void };

/**
 * The frame every World demo shares: a fixed full-screen layer over the lab
 * page, the lazily loaded scene, the stop copy as real DOM text (readable by
 * screen readers and crawlers), and the controls. Wheel, arrow keys,
 * PageUp/Down, space, swipe or the buttons move one stop per gesture; Esc
 * leaves for the index. Panels enter slowly once the camera is under way and
 * leave fast. Grain and vignette are CSS, so every tier gets them for free.
 *
 * `room` (the Desk): the camera can pull back from the screen to the room.
 * Esc or scrolling back from the first stop pulls back; any move goes in
 * again; Esc in the room leaves. `panel`: "overlay" puts the copy over the
 * scene, "phone" only on the low tier (the scene shows it otherwise), and
 * the copy is always in the DOM for screen readers.
 */
export function WorldShell({
  name,
  Scene,
  panel = "overlay",
  accent,
  room = false,
  introS,
  extra,
}: {
  name: string;
  Scene: ComponentType<SceneProps>;
  panel?: "overlay" | "phone";
  accent: string;
  room?: boolean;
  /** Intro length in seconds; the shared default when left out. */
  introS?: number;
  /** Demo-specific controls drawn in the frame (the Desk's sound toggle). */
  extra?: (rig: Rig) => ReactNode;
}) {
  const [tier, setTier] = useState<Tier | null>(null);
  const [rig] = useState<Rig>(() => makeRig(typeof window !== "undefined" && reducedMotion(), introS));
  const [index, setIndex] = useState(0);
  const [ready, setReady] = useState(false);
  const [introDone, setIntroDone] = useState(false);
  const [touched, setTouched] = useState(false);
  const [outside, setOutside] = useState(false);
  const router = useRouter();
  const pull = useCallback(
    (out: 0 | 1) => {
      setOut(rig, out);
      setOutside(out === 1);
    },
    [rig],
  );

  useEffect(() => {
    // Deferred a task so detection does not run during hydration.
    const t = setTimeout(() => setTier(detectTier()), 0);
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      clearTimeout(t);
      root.style.overflow = prev;
    };
  }, []);

  const onReady = useCallback(() => {
    setReady(true);
    startIntro(rig);
  }, [rig]);

  // Never leave the cover down: if an asset fails, show what there is.
  useEffect(() => {
    if (!tier || tier === "poster" || ready) return;
    const t = setTimeout(onReady, 20000);
    return () => clearTimeout(t);
  }, [tier, ready, onReady]);

  // The first panel arrives part-way through the intro, or at once if skipped.
  useEffect(() => {
    if (!ready || introDone) return;
    const t = setTimeout(() => setIntroDone(true), rig.reduced ? 0 : rig.introS * 520);
    return () => clearTimeout(t);
  }, [ready, introDone, rig]);

  const go = useCallback((i: number) => {
    const r = rig;
    const next = Math.max(0, Math.min(STOPS.length - 1, i));
    setTouched(true);
    if (r.intro < 1) {
      skipIntro(r);
      setIntroDone(true);
    }
    if (room && r.out) pull(0);
    setTarget(r, next);
    setIndex(next);
  }, [rig, room, pull]);

  // Input: one stop per gesture.
  useEffect(() => {
    if (!tier) return;
    let acc = 0;
    let last = 0;
    let lockUntil = 0;
    const step = (d: number) => {
      if (room && rig.intro >= 1) {
        if (rig.out) return pull(0);
        if (rig.index === 0 && d < 0) return pull(1);
      }
      go(rig.index + d);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const now = performance.now();
      if (now - last > 170) acc = 0;
      last = now;
      if (now < lockUntil) {
        lockUntil = now + 170; // inertia keeps the gesture alive
        return;
      }
      acc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (Math.abs(acc) > 30) {
        step(Math.sign(acc));
        acc = 0;
        lockUntil = now + 700;
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key)) step(1);
      else if (["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key)) step(-1);
      else if (e.key === "Home") go(0);
      else if (e.key === "End") go(STOPS.length - 1);
      else if (e.key === "Escape") {
        if (room && !rig.out && rig.intro >= 1) pull(1);
        else router.push("/motion/worlds");
      }
      else return;
      e.preventDefault();
    };
    let sx = 0;
    let sy = 0;
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0]!.clientX;
      sy = e.touches[0]!.clientY;
    };
    const onEnd = (e: TouchEvent) => {
      const t = e.changedTouches[0]!;
      const dx = sx - t.clientX;
      const dy = sy - t.clientY;
      const d = Math.abs(dy) > Math.abs(dx) ? dy : dx;
      if (Math.abs(d) > 44) step(Math.sign(d));
    };
    const onMove = (e: PointerEvent) => {
      const r = rig;
      if (r.reduced || e.pointerType !== "mouse") return;
      setPointer(r, (e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1);
    };
    addEventListener("wheel", onWheel, { passive: false });
    addEventListener("keydown", onKey);
    addEventListener("touchstart", onStart, { passive: true });
    addEventListener("touchend", onEnd, { passive: true });
    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      removeEventListener("wheel", onWheel);
      removeEventListener("keydown", onKey);
      removeEventListener("touchstart", onStart);
      removeEventListener("touchend", onEnd);
      removeEventListener("pointermove", onMove);
    };
  }, [tier, go, rig, router, room, pull]);

  const stop = STOPS[index]!;
  return (
    <div className="wd-shell" style={{ "--wd-accent": accent } as React.CSSProperties} data-ready={ready ? "" : undefined}>
      {tier && tier !== "poster" && (
        <div className="wd-canvas" aria-hidden="true">
          <Scene rig={rig} tier={tier} index={index} onReady={onReady} go={go} />
        </div>
      )}
      {tier === "poster" && <Poster name={name} />}
      <div className="wd-grain" aria-hidden="true" />
      <div className="wd-vignette" aria-hidden="true" />
      <div className="wd-cover" aria-hidden="true" />

      <header className="wd-top">
        <Link href="/motion/worlds" className="wd-mono wd-back">
          ← Worlds
        </Link>
        <span className="wd-mono wd-name">{name}</span>
        <Link href="/" className="wd-mono wd-exit">
          Exit
        </Link>
      </header>

      {tier !== "poster" && introDone && (panel === "overlay" || tier === "low" ? <Panel stop={stop} /> : <Panel stop={stop} hidden />)}
      {room && introDone && tier !== "poster" && (
        <button type="button" className="wd-mono wd-room" onClick={() => pull(outside ? 0 : 1)}>
          {outside ? "Back to the screen" : "Step back"}
        </button>
      )}
      {tier !== "poster" && (
        <nav className="wd-rail" aria-label="Places">
          <span className="wd-mono wd-count" aria-hidden="true">
            {stop.kind === "project" ? `${pad(stop.n)} / ${pad(PROJECT_COUNT)}` : stop.label}
          </span>
          <ol>
            {STOPS.map((s, i) => (
              <li key={s.key}>
                <button type="button" aria-label={s.label} aria-current={i === index ? "step" : undefined} onClick={() => go(i)}>
                  <i />
                </button>
              </li>
            ))}
          </ol>
          <div className="wd-arrows">
            <button type="button" className="wd-mono" onClick={() => go(index - 1)} disabled={index === 0} aria-label="Previous place">
              ↑
            </button>
            <button type="button" className="wd-mono" onClick={() => go(index + 1)} disabled={index === STOPS.length - 1} aria-label="Next place">
              ↓
            </button>
          </div>
        </nav>
      )}
      {tier !== "poster" && ready && extra?.(rig)}
      {tier !== "poster" && ready && !touched && <p className="wd-mono wd-hint">Scroll, swipe or ← → · Esc to leave</p>}
    </div>
  );
}

/** The copy of one stop. Leaves in 180 ms, then the next one rises in. */
function Panel({ stop, hidden = false }: { stop: Stop; hidden?: boolean }) {
  const [shown, setShown] = useState(stop);
  const leaving = stop.key !== shown.key;
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setShown(stop), 180);
    return () => clearTimeout(t);
  }, [stop, leaving]);
  return (
    <section className={hidden ? "wd-sr" : "wd-panel"} aria-live="polite" data-kind={shown.kind}>
      <StopCopy key={shown.key} stop={shown} leaving={leaving} />
    </section>
  );
}

/** The words for a stop, as plain DOM. Used by the overlay and on screens. */
export function StopCopy({ stop, leaving = false }: { stop: Stop; leaving?: boolean }) {
  const i = (n: number) => ({ "--i": n }) as React.CSSProperties;
  return (
    <div className="wd-copy" data-leave={leaving ? "" : undefined}>
      {stop.kind === "intro" && (
        <>
          <h1 className="wd-h wd-h-xl" style={i(0)}>
            {stop.title}
          </h1>
          <p className="wd-lead" style={i(1)}>
            {stop.line}
          </p>
        </>
      )}
      {stop.kind === "project" && (
        <>
          <p className="wd-mono wd-kicker" style={i(0)}>
            {pad(stop.n)} — {stop.project.stack.slice(0, 2).join(" · ")}
          </p>
          <h2 className="wd-h" style={i(1)}>
            {stop.project.title}
          </h2>
          <p className="wd-lead" style={i(2)}>
            {stop.project.summary}
          </p>
          <Link className="wd-mono wd-open" href={`/work/${stop.project.slug}`} style={i(3)}>
            Open the case →
          </Link>
        </>
      )}
      {stop.kind === "about" && (
        <>
          <p className="wd-mono wd-kicker" style={i(0)}>
            {stop.role}
          </p>
          <h2 className="wd-h" style={i(1)}>
            {stop.title}
          </h2>
          <ul className="wd-services" style={i(2)}>
            {stop.services.map((s) => (
              <li key={s.title}>
                <b>{s.title}</b> {s.body}
              </li>
            ))}
          </ul>
        </>
      )}
      {stop.kind === "contact" && (
        <>
          <h2 className="wd-h" style={i(0)}>
            {stop.title}
          </h2>
          <p className="wd-lead" style={i(1)}>
            {stop.line}
          </p>
          <a className="wd-mail" href={`mailto:${stop.email}`} style={i(2)}>
            {stop.email}
          </a>
        </>
      )}
    </div>
  );
}

/** No WebGL: the same places as a still list. */
function Poster({ name }: { name: string }) {
  return (
    <div className="wd-poster">
      <p className="wd-mono wd-kicker">{name} · still version (no WebGL here)</p>
      {STOPS.map((s) => (
        <div key={s.key} className="wd-poster-stop">
          {s.kind === "project" && s.project.shot && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={s.project.shot.src} alt={s.project.shot.alt} loading="lazy" />
          )}
          <StopCopy stop={s} />
        </div>
      ))}
    </div>
  );
}
