"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { phaseName } from "./day-phase";
import type { View } from "./room-scene";
import { loadStudioStatus, type StudioStatus } from "./studio-status";

/**
 * /room's client half. The page paints as plain HTML (heading, the button,
 * the same project list as text); three.js, fiber and the scene are fetched
 * only when "Enter the studio" is pressed.
 *
 * Room v2: each idea is a feature the dev panel can switch, so Adrian can
 * keep or drop it: clickable objects, day/night, the living monitor, the
 * scroll tour, the mood (brighter, lamp glow), the live studio.
 */
const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

export type RoomProject = { slug: string; title: string; summary: string };
export type Panel = "about" | "contact" | null;
export type Features = {
  objects: boolean;
  daynight: boolean;
  living: boolean;
  tour: boolean;
  mood: boolean;
  studio: boolean;
};
export type AboutInfo = {
  name: string;
  role: string;
  bio: string[];
  github: string;
  linkedin: string;
  resume: string;
  email: string;
};

const FEATURES: [keyof Features, string][] = [
  ["objects", "Clickable objects"],
  ["daynight", "Day / night"],
  ["living", "Living monitor"],
  ["tour", "Scroll tour"],
  ["mood", "Mood (glow)"],
  ["studio", "Live studio"],
];
const ALL_ON: Features = { objects: true, daynight: true, living: true, tour: true, mood: true, studio: true };
const STORE = "room-v2-features";

type Stage = "idle" | "loading" | "ready" | "nogl";

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Screen content width in CSS px: dense on large viewports, larger type
 *  (fewer px across the same glass) on small ones. */
const screenWidth = () => (Math.min(innerWidth, innerHeight * 1.6) < 760 ? 520 : 960);
const localHour = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};
const fmtHour = (h: number) =>
  `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;

export function RoomEntry({ projects, about }: { projects: RoomProject[]; about: AboutInfo }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [view, setView] = useState<View>("wide");
  const [arrived, setArrived] = useState<View>("wide");
  const [opts, setOpts] = useState({ reduced: false, screenPx: 960 });
  const [selected, setSelected] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  const [features, setFeatures] = useState<Features>(ALL_ON);
  const [lampOn, setLampOn] = useState(true);
  const [liveTime, setLiveTime] = useState(true);
  const [hour, setHour] = useState(20);
  const [label, setLabel] = useState<string | null>(null);
  const [tourEnd, setTourEnd] = useState(false);
  const [studio, setStudio] = useState<StudioStatus | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const look = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  const enter = () => {
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
      setStage("nogl");
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Features> | null;
      if (saved) setFeatures({ ...ALL_ON, ...saved });
    } catch {
      /* ignore a bad store */
    }
    setOpts({ reduced: reducedMotion(), screenPx: screenWidth() });
    setHour(localHour());
    setStage("loading");
    loadStudioStatus().then(setStudio, () => setStudio(null));
  };

  const toggle = (k: keyof Features) => {
    const next = { ...features, [k]: !features[k] };
    localStorage.setItem(STORE, JSON.stringify(next));
    setFeatures(next);
    // Turning a feature off leaves its mode.
    if (!next.tour && view === "tour") setView("wide");
    if (!next.objects) setPanel(null);
  };

  // Live time: follow the clock, once a minute.
  useEffect(() => {
    if (!liveTime || stage === "idle") return;
    const id = setInterval(() => setHour(localHour()), 60_000);
    return () => clearInterval(id);
  }, [liveTime, stage]);

  // Esc: a panel closes first; then the screen or the tour back to the
  // wide view; from the wide view, out of the room.
  const leave = useCallback(() => {
    if (panel) setPanel(null);
    else if (view !== "wide") setView("wide");
    else setStage("idle");
  }, [panel, view]);

  useEffect(() => {
    if (stage === "idle" || stage === "nogl") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
    };
    addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [stage, leave]);

  // Focus follows the view.
  useEffect(() => {
    if (stage !== "ready" || panel) return;
    if (arrived === "screen" || arrived === "tour") back.current?.focus({ preventScroll: true });
    else look.current?.focus({ preventScroll: true });
  }, [arrived, stage, panel]);
  useEffect(() => {
    if (panel) panelRef.current?.focus();
  }, [panel]);

  // K1-style cursor label (pointer: fine only): one fixed element moved by
  // transform; no React render per move.
  const cursor = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (stage !== "ready" || !matchMedia("(pointer: fine)").matches) return;
    const onMove = (e: PointerEvent) => {
      if (cursor.current) cursor.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
    };
    addEventListener("pointermove", onMove, { passive: true });
    return () => removeEventListener("pointermove", onMove);
  }, [stage]);

  const open = stage === "loading" || stage === "ready";
  const phase = features.daynight ? phaseName(hour) : "fixed";
  return (
    <>
      <section className="room-intro">
        <p className="room-kicker">N2S · a room test</p>
        <h1 className="room-title">The studio, as a room.</h1>
        <p className="room-lede">
          A small 3D corner of the studio. The monitor on the desk holds the real project list: click it to sit
          down, Esc to stand up.
        </p>
        <button type="button" className="room-enter" onClick={enter} disabled={open}>
          Enter the studio
        </button>
        {stage === "nogl" && (
          <p className="room-note" role="status">
            This browser can&rsquo;t draw the room (no WebGL). The projects are listed below.
          </p>
        )}
      </section>

      <section className="room-fallback" aria-labelledby="room-list">
        <h2 id="room-list" className="room-kicker">
          The projects, without the room
        </h2>
        <ol>
          {projects.map((p) => (
            <li key={p.slug}>
              <a href={`/motion/${p.slug}`}>
                <span className="room-fallback-title">{p.title}</span>
                <span className="room-fallback-summary">{p.summary}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      {open && (
        <div
          className="room-stage"
          data-ready={stage === "ready" ? "" : undefined}
          data-reduced={opts.reduced ? "" : undefined}
          data-view={view}
          data-arrived={arrived}
          data-phase={phase}
          role="dialog"
          aria-modal="true"
          aria-label="The studio"
        >
          <RoomScene
            view={view}
            reduced={opts.reduced}
            projects={projects}
            screenPx={opts.screenPx}
            selected={selected}
            features={features}
            hour={hour}
            lampOn={lampOn}
            studio={studio}
            onReady={() => setStage("ready")}
            onArrive={setArrived}
            onPickScreen={() => setView("screen")}
            onPickBook={(slug) => {
              setSelected(slug);
              setView("screen");
            }}
            onSelect={setSelected}
            onToggleLamp={() => setLampOn((v) => !v)}
            onPanel={setPanel}
            onHover={setLabel}
            onTourEnd={setTourEnd}
          />
          {stage === "loading" && (
            <p className="room-loading" role="status">
              Opening the studio…
            </p>
          )}

          <div className="room-cursor" ref={cursor} data-on={label ? "" : undefined} aria-hidden="true">
            <span>{label}</span>
          </div>

          {features.studio && studio && view !== "screen" && (
            <p className="room-studio" role="status">
              <span className="room-studio-tag">{studio.source === "sample" ? "Sample data" : "Live"}</span>
              Agents on the shelf: {studio.counts.working} working · {studio.counts.waiting} waiting ·{" "}
              {studio.counts.done} done
            </p>
          )}
          {features.living && view === "wide" && <p className="room-demo-note">Screen: demo, fictional sessions</p>}

          <div className="room-hud">
            {view === "wide" ? (
              <>
                <div className="room-hud-group">
                  <button type="button" className="room-btn" onClick={() => setStage("idle")}>
                    ← Leave
                  </button>
                  {features.tour && (
                    <button type="button" className="room-btn" onClick={() => setView("tour")}>
                      Scroll tour
                    </button>
                  )}
                </div>
                <div className="room-hud-group">
                  {features.objects && (
                    <>
                      <button type="button" className="room-btn" onClick={() => setPanel("about")}>
                        About
                      </button>
                      <button type="button" className="room-btn" onClick={() => setPanel("contact")}>
                        Contact
                      </button>
                    </>
                  )}
                  <button
                    ref={look}
                    type="button"
                    className="room-btn"
                    onClick={() => {
                      setSelected(null);
                      setView("screen");
                    }}
                  >
                    Look at the screen
                  </button>
                </div>
              </>
            ) : (
              <>
                <button ref={back} type="button" className="room-btn" onClick={() => setView("wide")}>
                  {view === "tour" ? "← Exit tour" : "← Back"} <kbd>Esc</kbd>
                </button>
                {view === "tour" && (
                  <p className="room-tour-hint" aria-live="polite">
                    {tourEnd ? "End of the tour: click the monitor." : "Scroll to move through the room."}
                  </p>
                )}
              </>
            )}
          </div>

          {panel && (
            <div
              className="room-panel"
              ref={panelRef}
              tabIndex={-1}
              role="dialog"
              aria-label={panel === "about" ? "About" : "Contact"}
            >
              <button type="button" className="room-panel-close" onClick={() => setPanel(null)}>
                Close <kbd>Esc</kbd>
              </button>
              {panel === "about" ? (
                <>
                  <p className="room-kicker">About</p>
                  <h2 className="room-panel-title">{about.name}</h2>
                  <p className="room-panel-role">{about.role}</p>
                  {about.bio.length ? (
                    about.bio.map((b, i) => <p key={i}>{b}</p>)
                  ) : (
                    <p className="room-placeholder">[placeholder] Bio: not written yet (lib/about.ts).</p>
                  )}
                  <ul className="room-panel-links">
                    <li>
                      <a href={about.github}>GitHub</a>
                    </li>
                    <li>
                      {about.linkedin ? <a href={about.linkedin}>LinkedIn</a> : <span className="room-placeholder">[placeholder] LinkedIn</span>}
                    </li>
                    <li>
                      {about.resume ? <a href={about.resume}>Résumé</a> : <span className="room-placeholder">[placeholder] Résumé</span>}
                    </li>
                  </ul>
                </>
              ) : (
                <>
                  <p className="room-kicker">Contact</p>
                  <h2 className="room-panel-title">Write to the studio.</h2>
                  <ul className="room-panel-links">
                    <li>
                      <a href={`mailto:${about.email}`}>{about.email}</a>
                    </li>
                    <li>
                      <a href={about.github}>GitHub</a>
                    </li>
                  </ul>
                </>
              )}
            </div>
          )}

          <details className="room-dev">
            <summary>Dev</summary>
            <fieldset>
              <legend className="sr-only">Features</legend>
              {FEATURES.map(([k, name]) => (
                <label key={k}>
                  <input type="checkbox" checked={features[k]} onChange={() => toggle(k)} /> {name}
                </label>
              ))}
            </fieldset>
            <label className="room-dev-row">
              <input type="checkbox" checked={lampOn} onChange={() => setLampOn((v) => !v)} /> Lamp on
            </label>
            <label className="room-dev-row">
              <input
                type="checkbox"
                checked={liveTime}
                onChange={() => {
                  if (!liveTime) setHour(localHour());
                  setLiveTime(!liveTime);
                }}
              />{" "}
              Local time
            </label>
            <label className="room-dev-slider">
              <span>
                Hour {fmtHour(hour)} · {phase}
              </span>
              <input
                type="range"
                min={0}
                max={23.75}
                step={0.25}
                value={hour}
                aria-label="Preview hour"
                disabled={!features.daynight}
                onChange={(e) => {
                  setLiveTime(false);
                  setHour(Number(e.target.value));
                }}
              />
            </label>
          </details>
        </div>
      )}
    </>
  );
}
