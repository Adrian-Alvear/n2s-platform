"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Project } from "../motion/projects";
import { phaseName } from "./day-phase";
import type { Board } from "./room-canvas";
import type { View } from "./room-scene";
import { pageOrder, type ScreenPage } from "./screen-site";
import { available, DISCOVER, FOUND_STORE, readFound, screenMode, type Act } from "./discover";
import { ScreenBar } from "./screen-bar";
import { NEW_TAB, ScreenBrowser } from "./screen-browser";
import { ScreenK15 } from "./screen-k15";
import { HoverLabel, type HoverTip } from "./hover-tip";
import { FLOOR_LAMP_KINDS, type FloorLampKind } from "./room-options";
import { LightsPanel } from "./lights-panel";
import { DEFAULT_LIGHTS, LIGHT_KEYS, LIGHTS_STORE, readLights, type LightKey, type Tones } from "./light-tones";
import { unlockKeySound } from "./key-sound";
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
export type Panel = "about" | "contact" | "note" | null;
export type { Act } from "./discover";
/** v4: the room's movable things. `spin` counts the chair's turns. */
export type RoomState = {
  blind: boolean;
  light: boolean;
  drawer: boolean;
  playing: boolean;
  spin: number;
  /** v5: the practical lights, all on at first. */
  pendants: boolean;
  floorLamp: boolean;
  track: boolean;
  /** v6: the LED strip behind the monitor. */
  led: boolean;
};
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
  books: boolean;
  browser: boolean;
  k15: boolean;
  bar: boolean;
  blind: boolean;
  roomlight: boolean;
  chair: boolean;
  music: boolean;
  drawer: boolean;
  draw: boolean;
  hints: boolean;
  warm: boolean;
  /** v9: the oak slat wall, the plants, the oak plank floor. */
  slats: boolean;
  plants: boolean;
  planks: boolean;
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
  ["books", "Project books"],
  ["things", "Night table display"],
  ["k15", "K15 on the screen"],
  ["browser", "Still browser frame (if no K15)"],
  ["bar", "Plain browser bar (if neither)"],
  ["site", "Mini site (if none of those)"],
  ["blind", "Window blind"],
  ["roomlight", "Light switch"],
  ["chair", "Spinning chair"],
  ["music", "Record player"],
  ["drawer", "Drawer note"],
  ["draw", "Draw on the board"],
  ["hints", "Hints + found counter"],
  ["warm", "Warm practical lights"],
  ["slats", "Oak slat wall"],
  ["plants", "Plants"],
  ["planks", "Oak plank floor"],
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
  books: true,
  // v6: K15 is the screen; Still's frame and the plain bar are switches.
  browser: false,
  k15: true,
  bar: false,
  blind: true,
  roomlight: true,
  chair: true,
  music: true,
  drawer: true,
  draw: true,
  hints: true,
  warm: true,
  slats: true,
  plants: true,
  planks: true,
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
  // v7: the close-up shows the screen at ~70 % of the view, so the page is
  // laid out at about that many pixels (drawn at ~1:1, crisp). Phones lay it
  // out at 800 (K15's wide layout, scaled down; Full screen opens it 1:1).
  if (site) return Math.min(w, h * 1.6) < 760 ? 800 : Math.max(640, Math.round(Math.min(w, h * 1.6) * 0.69));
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
  const [tip, setTip] = useState<HoverTip | null>(null);
  // v8: which standing lamp (Dev panel); Arc by default, for Adrian to compare.
  const [floorKind, setFloorKindState] = useState<FloorLampKind>(() => {
    try {
      const k = typeof window === "undefined" ? null : localStorage.getItem("room-v8-floorlamp");
      return FLOOR_LAMP_KINDS.includes(k as FloorLampKind) ? (k as FloorLampKind) : "arc";
    } catch {
      return "arc";
    }
  });
  const setFloorKind = (k: FloorLampKind) => {
    setFloorKindState(k);
    try {
      localStorage.setItem("room-v8-floorlamp", k);
    } catch {}
  };
  // v9: the visitor's light tones (the Lights panel), remembered locally.
  const [tones, setTones] = useState<Tones>(DEFAULT_LIGHTS.tones);
  const [lightsOpen, setLightsOpen] = useState(false);
  const lightsBtn = useRef<HTMLButtonElement>(null);
  const [tourEnd, setTourEnd] = useState(false);
  const [info, setInfo] = useState(false);
  const [studio, setStudio] = useState<StudioStatus | null>(null);
  // v4: the browser's path, the room's movable things, what has been found.
  const [path, setPath] = useState(NEW_TAB);
  const [screenSeen, setScreenSeen] = useState(false);
  // v7: sound. Off until the visitor turns it on (a gesture: the browser
  // only lets audio start from one); the key sound is on with it unless
  // switched off. Both remembered.
  const [sound, setSoundState] = useState(false);
  const [keySound, setKeySoundState] = useState(() => {
    try {
      return typeof window === "undefined" || localStorage.getItem("room-v7-keysound") !== "off";
    } catch {
      return true;
    }
  });
  // Phones: K15 full screen, for this visit to the screen only.
  const [visit, setVisit] = useState(0);
  const [k15Full, setK15Full] = useState(-1);
  const setSound = (on: boolean) => {
    setSoundState(on);
    if (on) unlockKeySound();
    else {
      music(false);
      setRoom((r) => (r.playing ? { ...r, playing: false } : r));
    }
  };
  const setKeySound = (on: boolean) => {
    setKeySoundState(on);
    try {
      localStorage.setItem("room-v7-keysound", on ? "on" : "off");
    } catch {}
  };
  const soundUi = {
    label: !sound ? "Sound off" : keySound ? "Key sound on" : "Key sound off",
    toggle: () => {
      if (!sound) {
        setSound(true);
        setKeySound(true);
      } else setKeySound(!keySound);
    },
  };
  const [room, setRoom] = useState<RoomState>({
    blind: false,
    light: false,
    drawer: false,
    playing: false,
    spin: 0,
    pendants: true,
    floorLamp: true,
    track: true,
    led: true,
  });
  const [found, setFound] = useState<Set<Act>>(() => new Set());
  const [boardClear, setBoardClear] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  const look = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const mode = screenMode(features);
  /** The screen runs its own page (K15, Still, the bar): keys, focus, Esc. */
  const ownUi = mode === "k15" || mode === "still" || mode === "bar";
  const screenPx = screenWidth(opts.w, opts.h, mode !== "legacy");
  /** Phones: zoom in, then the real page full screen (a frame in 3D is
   *  too small to read there). */
  const phone = opts.w < 700;

  const find = useCallback((a: Act) => {
    setFound((old) => {
      if (old.has(a)) return old;
      const next = new Set(old).add(a);
      try {
        localStorage.setItem(FOUND_STORE, JSON.stringify([...next]));
      } catch {
        /* private mode */
      }
      return next;
    });
  }, []);
  /** To the monitor, showing this path. */
  const toScreen = (p?: string) => {
    if (p) setPath(p);
    setScreenSeen(true);
    setView("screen");
  };
  const music = (on: boolean) => {
    if (on) {
      if (!audio.current) {
        audio.current = new Audio("/room/night-piano.mp3");
        audio.current.loop = true;
        audio.current.volume = 0.45;
      }
      audio.current.play().catch(() => setRoom((r) => ({ ...r, playing: false })));
    } else audio.current?.pause();
  };
  useEffect(() => () => audio.current?.pause(), []);
  // The room's own things: each use is also a find.
  const act = (a: Act) => {
    find(a);
    if (a === "lamp") setLampOn((v) => !v);
    else if (a === "blind") setRoom((r) => ({ ...r, blind: !r.blind }));
    else if (a === "switch") setRoom((r) => ({ ...r, light: !r.light }));
    else if (a === "chair") setRoom((r) => ({ ...r, spin: r.spin + 1 }));
    else if (a === "record") {
      // Putting a record on is asking for sound: it turns sound on.
      if (!room.playing && !sound) setSound(true);
      music(!room.playing);
      setRoom((r) => ({ ...r, playing: !r.playing }));
    } else if (a === "drawer") {
      const open = !room.drawer;
      setRoom((r) => ({ ...r, drawer: open }));
      setPanel(open ? "note" : null);
    } else if (a === "board") setView("board");
    else if (a === "pendants") setRoom((r) => ({ ...r, pendants: !r.pendants }));
    else if (a === "floorlamp") setRoom((r) => ({ ...r, floorLamp: !r.floorLamp }));
    else if (a === "track") setRoom((r) => ({ ...r, track: !r.track }));
    else if (a === "led") setRoom((r) => ({ ...r, led: !r.led }));
  };
  /** v9: a light on or off from the Lights panel (not a find: no clicking
   *  the thing itself). */
  const toggleLight = (k: LightKey) => {
    if (k === "desk") setLampOn((v) => !v);
    else if (k === "pend") setRoom((r) => ({ ...r, pendants: !r.pendants }));
    else if (k === "floor") setRoom((r) => ({ ...r, floorLamp: !r.floorLamp }));
    else if (k === "track") setRoom((r) => ({ ...r, track: !r.track }));
    else setRoom((r) => ({ ...r, led: !r.led }));
  };
  const closeLights = () => {
    setLightsOpen(false);
    lightsBtn.current?.focus({ preventScroll: true });
  };
  const closePanel = () => {
    if (panel === "note") setRoom((r) => ({ ...r, drawer: false }));
    setPanel(null);
  };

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
    setPath(NEW_TAB);
    try {
      setFound(readFound(localStorage.getItem(FOUND_STORE)));
      const l = readLights(localStorage.getItem(LIGHTS_STORE));
      setTones(l.tones);
      setLampOn(l.on.desk);
      setRoom((r) => ({ ...r, pendants: l.on.pend, floorLamp: l.on.floor, track: l.on.track, led: l.on.led }));
    } catch {
      /* private mode */
    }
    setLightsOpen(false);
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
    if (!next.music && room.playing) {
      music(false);
      setRoom((r) => ({ ...r, playing: false }));
    }
    if (!next.drawer && panel === "note") closePanel();
  };
  const pickTier = (t: TierPick) => {
    localStorage.setItem(TIER_STORE, t);
    setTierPick(t);
    setTier(t === "auto" ? autoTier() : t);
  };

  // v9: remember the lights (tones and on/off), however they changed.
  useEffect(() => {
    if (stage !== "ready") return;
    try {
      const on = { desk: lampOn, pend: room.pendants, floor: room.floorLamp, track: room.track, led: room.led };
      localStorage.setItem(LIGHTS_STORE, JSON.stringify({ tones, on }));
    } catch {
      /* private mode */
    }
  }, [stage, tones, lampOn, room.pendants, room.floorLamp, room.track, room.led]);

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
    if (lightsOpen) {
      setLightsOpen(false);
      lightsBtn.current?.focus({ preventScroll: true });
    } else if (panel) {
      if (panel === "note") setRoom((r) => ({ ...r, drawer: false }));
      setPanel(null);
    } else if (info) setInfo(false);
    else if (view !== "wide") setView("wide");
    else setStage("idle");
  }, [panel, info, view, lightsOpen]);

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
      if (features.egg && stage === "ready" && unlock(e.key)) {
        setEmber((v) => !v);
        find("egg");
      }
      // On the monitor (mini site): arrows walk the site's pages, Enter opens.
      // The real site handles its own keys inside the frame.
      if (view === "screen" && mode === "site" && !panel) {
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
  }, [stage, leave, features.egg, mode, unlock, view, panel, order, page, projects, find]);

  // Focus follows the view.
  useEffect(() => {
    if (stage !== "ready" || panel) return;
    if (arrived === "screen" && ownUi) {
      // Into the page, so the keyboard works it at once.
      document
        .querySelector<HTMLElement>(".room-browser-full .rb-frame, .room-screen .rb-frame, .room-k15-full .rk-pill:last-child, .room-screen .rk-nav .rk-pill:last-child")
        ?.focus({ preventScroll: true });
      return;
    }
    if (arrived === "screen" && mode === "site") return; // the site focuses its own page (onArrive)
    if (arrived === "screen" || arrived === "tour" || arrived === "board") back.current?.focus({ preventScroll: true });
    else look.current?.focus({ preventScroll: true });
  }, [arrived, stage, panel, mode, ownUi]);
  useEffect(() => {
    if (panel) panelRef.current?.focus();
  }, [panel]);


  const open = stage === "loading" || stage === "ready";
  const avail = DISCOVER.filter((a) => available(a, features));
  const total = avail.length;
  const foundCount = avail.filter((a) => found.has(a)).length;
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
            room={room}
            path={path}
            phone={phone}
            found={found}
            screenSeen={screenSeen}
            keySound={sound && keySound}
            floorKind={floorKind}
            decor={{ slats: features.slats, plants: features.plants, planks: features.planks }}
            tones={tones}
            soundUi={soundUi}
            onExpand={() => setK15Full(visit)}
            boardClear={boardClear}
            onAct={act}
            onPath={setPath}
            onEscape={leave}
            onStandUp={() => setView("wide")}
            onReady={() => setStage("ready")}
            onArrive={(v) => {
              setArrived(v);
              if (v === "screen") setFocusKey((k) => k + 1);
              if (v !== "screen") setVisit((n) => n + 1);
            }}
            onPickScreen={() => toScreen()}
            onPickProject={(slug) => {
              setPage(slug);
              toScreen(`/work/${slug}`);
            }}
            onGo={setPage}
            onToggleLamp={() => act("lamp")}
            onPanel={setPanel}
            onHover={setTip}
            onTourEnd={setTourEnd}
          />
          {stage === "loading" && (
            <p className="room-loading" role="status">
              Opening the studio…
            </p>
          )}

          <HoverLabel tip={view === "wide" ? tip : null} />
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
                  <button type="button" className="room-btn" aria-pressed={sound} onClick={() => setSound(!sound)}>
                    {sound ? "Sound on" : "Sound off"}
                  </button>
                  <button
                    ref={lightsBtn}
                    type="button"
                    className="room-btn room-lights-btn"
                    aria-expanded={lightsOpen}
                    aria-controls={lightsOpen ? "room-lights" : undefined}
                    onClick={() => (lightsOpen ? closeLights() : setLightsOpen(true))}
                  >
                    Lights
                  </button>
                  {features.hints && total > 0 && (
                    <p className="room-found" aria-live="polite" title="Things in the room you have found">
                      Found {foundCount} / {total}
                    </p>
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
                      toScreen(NEW_TAB);
                    }}
                  >
                    Look at the screen
                  </button>
                </div>
              </>
            ) : view === "screen" && ownUi ? null : (
              <>
                <button ref={back} type="button" className="room-btn" onClick={() => setView("wide")}>
                  {view === "tour" ? "← Exit tour" : "← Room"} <kbd>Esc</kbd>
                </button>
                {view === "board" && (
                  <>
                    <p className="room-tour-hint">Draw with the pointer. It stays until you reload.</p>
                    <button type="button" className="room-btn" onClick={() => setBoardClear((n) => n + 1)}>
                      Clear the board
                    </button>
                  </>
                )}
                {view === "tour" && (
                  <p className="room-tour-hint" aria-live="polite">
                    {tourEnd ? "End of the tour: click the monitor." : "Scroll to move through the room."}
                  </p>
                )}
                {view === "screen" && mode === "site" && (
                  <p className="room-tour-hint room-screen-hint">↑ ↓ pages · Enter opens · Esc back to the room</p>
                )}
              </>
            )}
          </div>

          {lightsOpen && view === "wide" && !panel && (
            <LightsPanel
              keys={features.warm ? LIGHT_KEYS : (["desk"] as const)}
              tones={tones}
              on={{ desk: lampOn, pend: room.pendants, floor: room.floorLamp, track: room.track, led: room.led }}
              onTones={setTones}
              onToggle={toggleLight}
              onClose={closeLights}
            />
          )}

          {features.hints && stage === "ready" && view === "wide" && foundCount === 0 && !panel && !lightsOpen && (
            <p className="room-hint">The things in this room respond to a click.</p>
          )}

          {/* Phones: once the camera is at the screen, the page full screen. */}
          {phone && view === "screen" && arrived === "screen" && mode === "k15" && k15Full === visit && (
            <div className="room-k15-full" role="dialog" aria-label="N2S work">
              <ScreenK15 live start={path} projects={projects} onEscape={leave} onStandUp={() => setView("wide")} sound={soundUi} />
            </div>
          )}
          {phone && view === "screen" && arrived === "screen" && (mode === "still" || mode === "bar") && (
            <div className="room-browser-full" role="dialog" aria-label="The N2S site">
              {mode === "still" ? (
                <ScreenBrowser start={path} projects={projects} onPath={setPath} onEscape={leave} onStandUp={() => setView("wide")} />
              ) : (
                <ScreenBar start={path === NEW_TAB ? "/" : path} onPath={setPath} onEscape={leave} onStandUp={() => setView("wide")} />
              )}
            </div>
          )}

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
              aria-label={panel === "about" ? "About" : panel === "note" ? "A note in the drawer" : "Contact"}
              data-note={panel === "note" ? "" : undefined}
            >
              <button type="button" className="room-panel-close" onClick={closePanel}>
                Close <kbd>Esc</kbd>
              </button>
              {panel === "note" ? (
                <>
                  <p className="room-kicker">In the drawer</p>
                  <h2 className="room-panel-title">{about.name}</h2>
                  <p className="room-panel-role">{about.role}</p>
                  {about.bio.length ? (
                    about.bio.map((b, i) => <p key={i}>{b}</p>)
                  ) : (
                    <p className="room-placeholder">[placeholder] Bio: not written yet (lib/about.ts).</p>
                  )}
                  <p className="room-note-line">{board.line}</p>
                </>
              ) : panel === "about" ? (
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

          <details className="room-dev" hidden={view === "screen" && ownUi}>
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
            <fieldset className="room-dev-row room-dev-pick">
              <legend>Standing lamp</legend>
              {(["mushroom", "globe", "arc"] as const).map((k) => (
                <label key={k}>
                  <input type="radio" name="room-floorlamp" checked={floorKind === k} onChange={() => setFloorKind(k)} />{" "}
                  {k === "mushroom" ? "Mushroom" : k === "globe" ? "Globe pole" : "Arc"}
                </label>
              ))}
            </fieldset>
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
