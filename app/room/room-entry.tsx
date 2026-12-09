"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import type { View } from "./room-scene";

/**
 * /room's client half. The page paints as plain HTML (heading, the button,
 * the same project list as text); three.js, fiber and the scene are fetched
 * only when "Enter the studio" is pressed.
 */
const RoomScene = dynamic(() => import("./room-scene"), { ssr: false });

export type RoomProject = { slug: string; title: string; summary: string };

type Stage = "idle" | "loading" | "ready" | "nogl";

const reducedMotion = () =>
  typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Screen content width in CSS px: dense on large viewports, larger type
 *  (fewer px across the same glass) on small ones, so the text stays
 *  legible once the camera faces the monitor. */
const screenWidth = () => (Math.min(innerWidth, innerHeight * 1.6) < 760 ? 520 : 960);

export function RoomEntry({ projects }: { projects: RoomProject[] }) {
  const [stage, setStage] = useState<Stage>("idle");
  const [view, setView] = useState<View>("wide");
  const [arrived, setArrived] = useState<View>("wide");
  const [opts, setOpts] = useState({ reduced: false, screenPx: 960 });
  const back = useRef<HTMLButtonElement>(null);
  const look = useRef<HTMLButtonElement>(null);

  const enter = () => {
    const probe = document.createElement("canvas");
    if (!probe.getContext("webgl2") && !probe.getContext("webgl")) {
      setStage("nogl");
      return;
    }
    setOpts({ reduced: reducedMotion(), screenPx: screenWidth() });
    setStage("loading");
  };

  // Esc: from the screen back to the wide view; from the wide view, out.
  const leave = useCallback(() => {
    if (view === "screen") setView("wide");
    else setStage("idle");
  }, [view]);

  useEffect(() => {
    if (stage === "idle" || stage === "nogl") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") leave();
    };
    addEventListener("keydown", onKey);
    // The room is full screen: keep the page under it from scrolling.
    document.documentElement.style.overflow = "hidden";
    return () => {
      removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = "";
    };
  }, [stage, leave]);

  // Focus follows the view: Back when at the screen, the monitor button
  // when back at the wide view.
  useEffect(() => {
    if (stage !== "ready") return;
    if (arrived === "screen") back.current?.focus({ preventScroll: true });
    else look.current?.focus({ preventScroll: true });
  }, [arrived, stage]);

  const open = stage === "loading" || stage === "ready";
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
          role="dialog"
          aria-modal="true"
          aria-label="The studio"
        >
          <RoomScene
            view={view}
            reduced={opts.reduced}
            projects={projects}
            screenPx={opts.screenPx}
            onReady={() => setStage("ready")}
            onArrive={setArrived}
            onPickScreen={() => setView("screen")}
          />
          {stage === "loading" && (
            <p className="room-loading" role="status">
              Opening the studio…
            </p>
          )}
          <div className="room-hud">
            {view === "wide" ? (
              <>
                <button type="button" className="room-btn" onClick={() => setStage("idle")}>
                  ← Leave
                </button>
                <button
                  ref={look}
                  type="button"
                  className="room-btn"
                  data-look=""
                  onClick={() => setView("screen")}
                >
                  Look at the screen
                </button>
              </>
            ) : (
              <button ref={back} type="button" className="room-btn" onClick={() => setView("wide")}>
                ← Back <kbd>Esc</kbd>
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
