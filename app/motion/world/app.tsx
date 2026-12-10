"use client";

import { Canvas } from "@react-three/fiber";
import Link from "next/link";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Signature } from "../kinetic/signature";
import type { Project } from "../projects";
import type { WorldStop } from "./stops";
import { Dust } from "./scene/dust";
import { Island } from "./scene/island";
import { makePlan, makeTiles } from "./scene/plan";
import { AboutPlace, ContactPlace, IntroPlace, Kiosk, Scatter, WorkGate } from "./scene/places";
import { Ambient, BubbleAnchor, CameraRig, Clock, Warmup } from "./scene/rig";
import { Robot } from "./scene/robot";
import { resetWorld, W } from "./scene/store";
import { Truck } from "./scene/truck";

/**
 * World mode (prototype, /motion/world): the site as a small island. This
 * whole module is a lazy chunk — nothing of it, three.js or the robot is
 * fetched until World mode is switched on.
 */
const VOID = "#05060a";

export type WorldAppProps = {
  stops: WorldStop[];
  projects: Project[];
  initialIndex: number;
  reduced: boolean;
  /** Phones: the lighter world (fewer props and lights, lower dpr, no live
   *  miniatures on the in-world screens; the close-up still has one). */
  light: boolean;
  email: string;
  onExit: (index: number) => void;
};

export default function WorldApp({ stops, projects, initialIndex, reduced, light, email, onExit }: WorldAppProps) {
  const plan = useMemo(() => makePlan(stops), [stops]);
  const tiles = useMemo(() => makeTiles(plan, light), [plan, light]);
  const projectBySlug = useMemo(() => new Map(projects.map((p) => [p.slug, p])), [projects]);
  const kioskOf = useMemo(() => {
    const m = new Map<number, number>();
    let k = 0;
    stops.forEach((s, i) => {
      if (s.place === "project") m.set(i, k++);
    });
    return m;
  }, [stops]);

  const [index, setIndex] = useState(initialIndex);
  const [arrivedAt, setArrivedAt] = useState(-1);
  const [started, setStarted] = useState(false);
  const [over, setOver] = useState(false);
  const [closeup, setCloseup] = useState(-1); // stop index, or -1
  const [panel, setPanel] = useState(false);
  const bubble = useRef<HTMLDivElement>(null);

  // One world at a time: reset the shared frame state on mount.
  useState(() => {
    resetWorld({ reduced, light, kiosks: plan.kiosks.length });
    if (reduced) W.delivered = W.delivered.map(() => -1000);
    return null;
  });

  const stop = stops[index]!;
  const arrived = arrivedAt === index;
  const closeKiosk = closeup >= 0 ? (kioskOf.get(closeup) ?? -1) : -1;

  const go = useCallback(
    (i: number) => {
      W.lastInput = performance.now();
      if (!over) return;
      setCloseup(-1);
      setPanel(false);
      setIndex(Math.max(0, Math.min(stops.length - 1, i)));
    },
    [over, stops.length],
  );
  const next = useCallback(() => go(index + 1 >= stops.length ? 0 : index + 1), [go, index, stops.length]);
  const back = useCallback(() => go(index - 1), [go, index]);
  const open = useCallback(
    (i: number) => {
      W.lastInput = performance.now();
      if (!over) return;
      setIndex(i);
      setCloseup(i);
    },
    [over],
  );

  // Lab-only handle for test scripts (?debug): the shared frame state.
  useEffect(() => {
    if (!window.location.search.includes("debug")) return;
    const w = window as unknown as { __world?: typeof W };
    w.__world = W;
    return () => {
      delete w.__world;
    };
  }, []);

  // The truck sets off the first time the robot heads into Work.
  useEffect(() => {
    if (!over) return;
    const place = stops[index]!.place;
    if ((place === "work" || place === "project") && W.truck < 0 && !W.reduced) W.truck = W.time;
  }, [index, over, stops]);

  const onArrive = useCallback(
    (i: number) => {
      setArrivedAt(i);
      if (stops[i]?.place === "about") W.laptop = W.time;
    },
    [stops],
  );

  // The close-up panel follows the camera move in.
  useEffect(() => {
    if (closeup < 0) return;
    const id = window.setTimeout(() => setPanel(true), reduced ? 0 : 750);
    return () => window.clearTimeout(id);
  }, [closeup, reduced]);

  // Keys, wheel and swipes. Esc closes the close-up first, then exits.
  const wheel = useRef({ acc: 0, until: 0 });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      W.lastInput = performance.now();
      if (e.key === "Escape") {
        e.preventDefault();
        if (closeup >= 0) {
          setCloseup(-1);
          setPanel(false);
        } else onExit(index);
      } else if (!over) {
        if (e.key === " " || e.key === "Enter") W.skip = true;
      } else if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        next();
      } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        back();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [closeup, index, next, back, onExit, over]);

  const onWheel = (e: React.WheelEvent) => {
    W.lastInput = performance.now();
    if (!over || closeup >= 0) return;
    const w = wheel.current;
    const now = performance.now();
    if (now < w.until) return;
    w.acc += e.deltaY + e.deltaX;
    if (Math.abs(w.acc) > 60) {
      if (w.acc > 0) next();
      else back();
      w.acc = 0;
      w.until = now + 700;
    }
  };
  const touch = useRef<{ x: number; y: number } | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) touch.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const s = touch.current;
    const t = e.changedTouches[0];
    touch.current = null;
    if (!s || !t || !over || closeup >= 0) return;
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    const d = Math.abs(dx) > Math.abs(dy) ? -dx : -dy;
    if (Math.abs(d) > 50) (d > 0 ? next : back)();
  };

  const places: [string, number][] = (["intro", "work", "about", "contact"] as const).map((p) => {
    const i = stops.findIndex((s) => s.place === p);
    return [stops[i]!.sign, i];
  });
  const placeOf = (i: number) => (stops[i]!.place === "project" ? "work" : stops[i]!.place);
  const closeStop = closeup >= 0 ? stops[closeup] : undefined;
  const closeProject = closeStop?.slug ? projectBySlug.get(closeStop.slug) : undefined;
  const nProjects = plan.kiosks.length;

  return (
    <div
      className={`wd-overlay${light ? " wd--light" : ""}`}
      role="dialog"
      aria-label="World mode"
      onWheel={onWheel}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      onPointerMove={() => {
        W.lastInput = performance.now();
      }}
      onPointerDownCapture={(e) => {
        W.lastInput = performance.now();
        if (!over && started) {
          W.skip = true;
          e.stopPropagation();
        }
      }}
    >
      <div className="wd-canvas" data-ready={started ? "" : undefined}>
        <Canvas
          frameloop="demand"
          dpr={light ? [1, 1.25] : [1, 1.75]}
          camera={{ fov: 35, near: 0.1, far: 120, position: [20, 22, 34] }}
          gl={{ antialias: true, powerPreference: light ? "low-power" : "high-performance" }}
          onPointerMissed={() => {
            if (closeup >= 0) {
              setCloseup(-1);
              setPanel(false);
            }
          }}
        >
          <color attach="background" args={[VOID]} />
          <fog attach="fog" args={[VOID, 26, 62]} />
          <hemisphereLight args={["#c8d2ea", "#1a1c24", 1.7]} />
          <directionalLight position={[-6, 12, 8]} intensity={2.3} color="#e6ebff" />
          <Clock started={started} onEntranceDone={() => setOver(true)} />
          <Suspense fallback={null}>
            <Island tiles={tiles} />
            <Scatter tiles={tiles} plan={plan} />
            {stops.map((s, i) => {
              const goHere = () => go(i);
              if (s.place === "intro") return <IntroPlace key={s.id} plan={plan} stop={s} onGo={goHere} />;
              if (s.place === "work") return <WorkGate key={s.id} plan={plan} stop={s} onGo={goHere} />;
              if (s.place === "about") return <AboutPlace key={s.id} plan={plan} stop={s} onGo={goHere} />;
              if (s.place === "contact") return <ContactPlace key={s.id} plan={plan} stop={s} onGo={goHere} />;
              const k = kioskOf.get(i)!;
              const p = projectBySlug.get(s.slug!)!;
              return (
                <Kiosk
                  key={s.id}
                  plan={plan}
                  k={k}
                  stop={s}
                  project={p}
                  active={index === i}
                  live={!light && over && arrived && index === i && closeup < 0}
                  onGo={goHere}
                  onOpen={() => open(i)}
                />
              );
            })}
            <Truck plan={plan} />
            <Robot plan={plan} index={index} onArrive={onArrive} onClick={next} />
            <Dust />
            <Warmup onReady={() => setStarted(true)} />
          </Suspense>
          <CameraRig plan={plan} index={index} arrived={arrived} closeup={closeKiosk} />
          <BubbleAnchor target={bubble} />
          <Ambient />
        </Canvas>
      </div>

      <nav className="wd-places font-mono" aria-label="Places">
        {places.map(([label, i]) => (
          <button key={label} type="button" aria-current={placeOf(index) === stops[i]!.place ? "true" : undefined} onClick={() => go(i)}>
            {label}
          </button>
        ))}
      </nav>
      <button type="button" className="wd-exit font-mono" onClick={() => onExit(index)}>
        Exit · Esc
      </button>

      {!over && started && !reduced && <p className="wd-skip font-mono">Click to skip</p>}

      <div ref={bubble} className="wd-bubble" data-side={stop.place === "project" ? "left" : "right"} data-show={over && arrived && closeup < 0 ? "" : undefined} aria-live="polite">
        <p className="wd-bubble-head font-mono">
          {String(index + 1).padStart(2, "0")} / {String(stops.length).padStart(2, "0")} · {stop.sign}
        </p>
        <p className="wd-bubble-title">{stop.title}</p>
        <p className="wd-bubble-line">{stop.line}</p>
        <div className="wd-bubble-nav font-mono">
          <button type="button" onClick={back} disabled={index === 0}>
            ← Back
          </button>
          <button type="button" onClick={next}>
            {index === stops.length - 1 ? "Start again" : "Next →"}
          </button>
          {stop.place === "project" && (
            <button type="button" onClick={() => open(index)}>
              Look closer
            </button>
          )}
          {stop.place === "contact" && (
            <a href={`mailto:${email}`} className="wd-bubble-link">
              {email}
            </a>
          )}
        </div>
      </div>

      {closeStop && closeProject && (
        <aside className="wd-close" data-show={panel ? "" : undefined} aria-label={closeStop.title}>
          <p className="wd-bubble-head font-mono">
            Work · {String((kioskOf.get(closeup) ?? 0) + 1).padStart(2, "0")} / {String(nProjects).padStart(2, "0")}
          </p>
          <h2 className="wd-close-title">{closeStop.title}</h2>
          <p className="wd-bubble-line">{closeStop.line}</p>
          <div className="wd-mini wd-mini--panel">{panel && <Signature key={closeProject.slug} project={closeProject} />}</div>
          <div className="wd-bubble-nav font-mono">
            <Link href={closeStop.href} className="wd-open">
              Open →
            </Link>
            <button
              type="button"
              onClick={() => {
                setCloseup(-1);
                setPanel(false);
              }}
            >
              Back to the world
            </button>
          </div>
        </aside>
      )}
    </div>
  );
}
