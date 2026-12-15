"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Project } from "../motion/projects";
import { phaseName } from "./day-phase";
import type { Board } from "./room-canvas";
import type { View } from "./room-scene";
import { pageOrder, type ScreenPage } from "./screen-site";
import { loadStudioStatus, type StudioStatus } from "./studio-status";
import { unlockMatcher } from "./unlock";

/**
 * /room's client half. The page paints as plain HTML (heading, the button,
 * the same project list as text); three.js, fiber and the scene are fetched
 * only when "Enter the studio" is pressed.
 *
 * Each idea is a feature the dev panel can switch (saved in localStorage),
 * so Adrian can keep or drop it. v2: clickable objects, day/night, the
 * living monitor, the scroll tour, the mood, the live studio. v3: project
 * objects (the books become a fallback), the browsable monitor, the
 * whiteboard, the hidden unlock, the premium look, the cinematic entrance,
 * the calm HUD, city lights at night.
 */
const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

export type RoomProject = Project;
export type Panel = "about" | "contact" | null;
export type Tier = "low" | "high";
export type Features = {
  objects: boolean;
  daynight: boolean;
  living: boolean;
  tour: boolean;
  mood: boolean;
  studio: boolean;
  things: boolean;
  site: boolean;
  board: boolean;
  egg: boolean;
  premium: boolean;
  entrance: boolean;
  calm: boolean;
  city: boolean;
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
  ["things", "Project objects (off: books)"],
  ["site", "Browsable monitor"],
  ["board", "Whiteboard"],
  ["egg", "Hidden unlock"],
  ["premium", "Premium look"],
  ["entrance", "Cinematic entrance"],
  ["calm", "Calm HUD"],
  ["city", "City lights at night"],
  ["daynight", "Day / night"],
  ["living", "Living monitor"],
  ["tour", "Scroll tour"],
  ["mood", "Mood (glow)"],
  ["studio", "Live studio"],
];
const ALL_ON: Features = {
  objects: true,
  daynight: true,
  living: true,
  tour: true,
  mood: true,
  studio: true,
  things: true,
  site: true,
  board: true,
  egg: true,
  premium: true,
  entrance: true,
  calm: true,
  city: true,
};
const STORE = "room-v2-features";
const TIER_STORE = "room-v3-tier";

type Stage = "idle" | "loading" | "ready" | "nogl";
type TierPick = "auto" | Tier;

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Quality tier: low on small CPUs, little memory or Save-Data. */
function autoTier(): Tier {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if ((n.hardwareConcurrency ?? 8) <= 4) return "low";
  if (n.deviceMemory !== undefined && n.deviceMemory < 4) return "low";
  if (n.connection?.saveData) return "low";
  return "high";
}

/** The monitor's width in CSS px. With the browsable monitor it is the
 *  screen's size when the camera faces it edge to edge, so the site is set
 *  at full resolution; otherwise the v2 sizes. */
export const screenWidth = (w: number, h: number, site: boolean) => {
  if (site) return Math.max(360, Math.round(Math.min(w, h * 1.6)));
  return Math.min(w, h * 1.6) < 760 ? 520 : 960;
};
const localHour = () => {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60;
};
const fmtHour = (h: number) =>
  `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60) % 60).padStart(2, "0")}`;

export function RoomEntry({ projects, about, board }: { projects: RoomProject[]; about: AboutInfo; board: Board }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [view, setView] = useState<View>("wide");
  const [arrived, setArrived] = useState<View>("wide");
  const [opts, setOpts] = useState({ reduced: false, w: 1440, h: 900 });
  const [page, setPage] = useState<ScreenPage>("home");
  const [focusKey, setFocusKey] = useState(0);
  const [panel, setPanel] = useState<Panel>(null);
  const [features, setFeatures] = useState<Features>(ALL_ON);
  const [tierPick, setTierPick] = useState<TierPick>("auto");
  const [tier, setTier] = useState<Tier>("high");
  const [lampOn, setLampOn] = useState(true);
  const [ember, setEmber] = useState(false);
  const [liveTime, setLiveTime] = useState(true);
  const [hour, setHour] = useState(20);
  const [label, setLabel] = useState<string | null>(null);
  const [tourEnd, setTourEnd] = useState(false);
  const [info, setInfo] = useState(false);
  const [studio, setStudio] = useState<StudioStatus | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const look = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const screenPx = screenWidth(opts.w, opts.h, features.site);

  const enter = () => {
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
      setStage("nogl");
      return;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? "null") as Partial<Features> | null;
      if (saved) setFeatures({ ...ALL_ON, ...saved });
      const t = localStorage.getItem(TIER_STORE) as TierPick | null;
      const pick = t === "low" || t === "high" ? t : "auto";
      setTierPick(pick);
      setTier(pick === "auto" ? autoTier() : pick);
    } catch {
      /* ignore a bad store */
    }
    setOpts({ reduced: reducedMotion(), w: innerWidth, h: innerHeight });
    setHour(localHour());
    setPage("home");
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
    if (!next.egg) setEmber(false);
  };
  const pickTier = (t: TierPick) => {
    localStorage.setItem(TIER_STORE, t);
    setTierPick(t);
    setTier(t === "auto" ? autoTier() : t);
  };

  // Live time: follow the clock, once a minute.
  useEffect(() => {
    if (!liveTime || stage === "idle") return;
    const id = setInterval(() => setHour(localHour()), 60_000);
    return () => clearInterval(id);
  }, [liveTime, stage]);

  // The screen's layout size follows the window.
  useEffect(() => {
    if (stage === "idle" || stage === "nogl") return;
    let t = 0;
    const onResize = () => {
      clearTimeout(t);
      t = window.setTimeout(() => setOpts((o) => ({ ...o, w: innerWidth, h: innerHeight })), 200);
    };
    addEventListener("resize", onResize);
    return () => {
      clearTimeout(t);
      removeEventListener("resize", onResize);
    };
  }, [stage]);

  // Esc: a panel or the info closes first; then the screen or the tour back
  // to the wide view; from the wide view, out of the room.
  const leave = useCallback(() => {
    if (panel) setPanel(null);
    else if (info) setInfo(false);
    else if (view !== "wide") setView("wide");
    else setStage("idle");
  }, [panel, info, view]);

  const order = useMemo(() => pageOrder(projects), [projects]);
  const unlock = useMemo(() => unlockMatcher(), []);
  useEffect(() => {
    if (stage === "idle" || stage === "nogl") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        leave();
        return;
      }
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select")) return;
      if (features.egg && stage === "ready" && unlock(e.key)) setEmber((v) => !v);
      // On the monitor: arrows walk the site's pages, Enter opens.
      if (view === "screen" && features.site && !panel) {
        const step = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
        if (step) {
          e.preventDefault();
          const i = Math.max(0, order.indexOf(page));
          setPage(order[(i + step + order.length) % order.length]!);
          setFocusKey((k) => k + 1);
        } else if (e.key === "Enter" && !el?.closest(".room-screen") && projects.some((p) => p.slug === page)) {
          document.querySelector<HTMLAnchorElement>(".room-screen .rs-open")?.click();
        }
      }
    };
    addEventListener("keydown", onKey);
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [stage, leave, features.egg, features.site, unlock, view, panel, order, page, projects]);

  // Focus follows the view.
  useEffect(() => {
    if (stage !== "ready" || panel) return;
    if (arrived === "screen" && features.site) return; // the site focuses its own page (onArrive)
    if (arrived === "screen" || arrived === "tour") back.current?.focus({ preventScroll: true });
    else look.current?.focus({ preventScroll: true });
  }, [arrived, stage, panel, features.site]);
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
  const disclosure = (
    <>
      The agents on the shelf show <b>sample data</b> (counts only). The terminal on the monitor is a <b>demo</b> with
      fictional sessions.
    </>
  );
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
          data-calm={features.calm ? "" : undefined}
          data-ember={ember && features.egg ? "" : undefined}
          role="dialog"
          aria-modal="true"
          aria-label="The studio"
        >
          <RoomScene
            view={view}
            arrived={arrived}
            reduced={opts.reduced}
            projects={projects}
            screenPx={screenPx}
            page={page}
            focusKey={focusKey}
            features={features}
            tier={tier}
            hour={hour}
            lampOn={lampOn}
            ember={ember}
            studio={studio}
            about={about}
            board={board}
            onReady={() => setStage("ready")}
            onArrive={(v) => {
              setArrived(v);
              if (v === "screen") setFocusKey((k) => k + 1);
            }}
            onPickScreen={() => setView("screen")}
            onPickProject={(slug) => {
              setPage(slug);
              setView("screen");
            }}
            onGo={setPage}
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
          <p className="sr-only" role="status">
            {ember && features.egg ? "Unlocked: the lamp burns ember, and the agents wave." : ""}
          </p>

          {!features.calm && features.studio && studio && view !== "screen" && (
            <p className="room-studio" role="status">
              <span className="room-studio-tag">{studio.source === "sample" ? "Sample data" : "Live"}</span>
              Agents on the shelf: {studio.counts.working} working · {studio.counts.waiting} waiting ·{" "}
              {studio.counts.done} done
            </p>
          )}
          {!features.calm && features.living && view === "wide" && (
            <p className="room-demo-note">Screen: demo, fictional sessions</p>
          )}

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
                  {features.calm && (
                    <button
                      type="button"
                      className="room-btn room-info-btn"
                      aria-expanded={info}
                      aria-label="About this room"
                      onClick={() => setInfo((v) => !v)}
                    >
                      i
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
                      setPage("home");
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
                  {view === "tour" ? "← Exit tour" : "← Room"} <kbd>Esc</kbd>
                </button>
                {view === "tour" && (
                  <p className="room-tour-hint" aria-live="polite">
                    {tourEnd ? "End of the tour: click the monitor." : "Scroll to move through the room."}
                  </p>
                )}
                {view === "screen" && features.site && (
                  <p className="room-tour-hint room-screen-hint">↑ ↓ pages · Enter opens · Esc back to the room</p>
                )}
              </>
            )}
          </div>

          {info && view === "wide" && (
            <div className="room-info" role="note">
              <p>{disclosure}</p>
              {studio && features.studio && (
                <p className="room-info-dim">
                  Now: {studio.counts.working} working · {studio.counts.waiting} waiting · {studio.counts.done} done
                </p>
              )}
            </div>
          )}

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
                  <p className="room-panel-fine">In this room: {disclosure}</p>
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
            <label className="room-dev-slider">
              <span>Quality · {tier}</span>
              <select value={tierPick} aria-label="Quality" onChange={(e) => pickTier(e.target.value as TierPick)}>
                <option value="auto">Auto</option>
                <option value="high">High</option>
                <option value="low">Low</option>
              </select>
            </label>
          </details>
        </div>
      )}
    </>
  );
}
