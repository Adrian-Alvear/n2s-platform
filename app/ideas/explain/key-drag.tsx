"use client";

import { useRef, useState } from "react";
import { useReducedMotion } from "../lib/client";
import { Cap } from "./frame";

export type Stage = { name: string; shows: string; text: string };

/**
 * (g) After Red Blob Games: drag the key press through the layers — key →
 * layer → rule → action — and each one resolves as the press reaches it;
 * at the end the window snaps. The chip moves with transform; on release
 * it settles on the nearest layer. Keyboard: it is a slider (arrows).
 * Reduced motion: no settling animation, the views just swap.
 */
export function KeyDrag({ stages }: { stages: Stage[] }) {
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [p, setP] = useState(0); // 0…1 along the track
  const [dragging, setDragging] = useState(false);
  const n = stages.length;
  const reached = Math.min(n - 1, Math.floor(p * n));
  const centre = (i: number) => (i + 0.5) / n;

  const fromPointer = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    setP(Math.min(1, Math.max(0, (x - r.left) / r.width)));
  };
  const settle = () => setP(centre(Math.min(n - 1, Math.floor(p * n))));

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stages.map((s, i) => (
          <div key={s.name} className="ideas-panel ideas-stage-card p-4" data-on={i <= reached ? "" : undefined}>
            <Cap>
              {i + 1} · {s.name}
            </Cap>
            <p className="font-display mt-2 text-lg leading-tight">{s.shows}</p>
          </div>
        ))}
      </div>

      <div ref={track} className="ideas-drag-track mt-5" onPointerDown={(e) => fromPointer(e.clientX)}>
        <div
          role="slider"
          tabIndex={0}
          aria-label="Key press: drag through the layers"
          aria-valuemin={1}
          aria-valuemax={n}
          aria-valuenow={reached + 1}
          aria-valuetext={stages[reached]!.name}
          data-cursor-label="Drag"
          className="ideas-chip"
          data-settling={!dragging && !reduced ? "" : undefined}
          style={{ "--p": p } as React.CSSProperties}
          onPointerDown={(e) => {
            e.stopPropagation();
            (e.target as HTMLElement).setPointerCapture(e.pointerId);
            setDragging(true);
          }}
          onPointerMove={(e) => dragging && fromPointer(e.clientX)}
          onPointerUp={() => {
            setDragging(false);
            settle();
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") setP(centre(Math.min(n - 1, reached + 1)));
            if (e.key === "ArrowLeft") setP(centre(Math.max(0, reached - 1)));
          }}
        >
          Alt+Q
        </div>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-[1fr_14rem]">
        <div aria-live="polite">
          <Cap>
            Reached: {stages[reached]!.name}
          </Cap>
          <p className="mt-2 max-w-xl text-base leading-relaxed">{stages[reached]!.text}</p>
        </div>
        <div className="ideas-screen" aria-label="A window on a screen" role="img">
          <span className="ideas-window ideas-move" data-snapped={reached === n - 1 ? "" : undefined} />
        </div>
      </div>
      <button type="button" className="ideas-btn mt-4" onClick={() => setP(0)}>
        Reset
      </button>
    </div>
  );
}
