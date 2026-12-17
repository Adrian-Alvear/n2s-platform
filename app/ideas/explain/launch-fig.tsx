"use client";

import { useId, useState } from "react";
import { Cap } from "./frame";

/*
 * A light 2D trajectory for the Launches explainer. The SHAPE is
 * illustrative — not any real flight, and there are no figures on it: the
 * point is how the project labels things, not the numbers.
 */
const PAD = { x: 70, y: 232 };
const STAGE_U = 0.42;

/** Upper-stage path, u = 0…1, in the 760 × 260 SVG. */
function ascent(u: number) {
  return { x: PAD.x + 620 * u ** 1.5, y: PAD.y - 190 * Math.sin((Math.min(u, 1) * Math.PI) / 2) ** 0.7 };
}
/** Booster return after staging, v = 0…1: a lob back to near the pad. */
function booster(v: number) {
  const s = ascent(STAGE_U);
  const end = { x: PAD.x + 70, y: PAD.y };
  return { x: s.x + (end.x - s.x) * v, y: s.y + (end.y - s.y) * v - 60 * Math.sin(v * Math.PI) };
}
const pts = (f: (u: number) => { x: number; y: number }, a: number, b: number, n = 60) =>
  Array.from({ length: n + 1 }, (_, i) => f(a + ((b - a) * i) / n))
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");

const EVENTS = [
  { u: 0, name: "Liftoff" },
  { u: STAGE_U, name: "Staging" },
];

/** layers: 1 curve · 2 + official events · 3 + staging and booster return. */
export function Trajectory({ layers, label }: { layers: 1 | 2 | 3; label: string }) {
  const [t, setT] = useState(0.55);
  const id = useId();
  const staged = layers >= 3 && t > STAGE_U;
  const ship = ascent(t);
  const boost = booster(Math.min(1, Math.max(0, (t - STAGE_U) / (1 - STAGE_U))));
  return (
    <figure className="ideas-panel p-4">
      <Cap>{label}</Cap>
      <svg viewBox="0 0 760 260" className="ideas-svg mt-2 w-full" role="img" aria-label={label}>
        {/* The ground, gently curved. */}
        <path d="M 0 250 Q 380 226 760 250" className="ideas-svg-hair" fill="none" />
        <rect x={PAD.x - 6} y={PAD.y} width={12} height={6} className="ideas-svg-solid" />
        <polyline points={pts(ascent, 0, 1)} className="ideas-svg-hair" fill="none" />
        <polyline points={pts(ascent, 0, Math.max(0.001, t))} className="ideas-svg-path" fill="none" />
        <text x={ascent(0.75).x} y={ascent(0.75).y - 14} className="ideas-svg-label ideas-faint">
          Reconstructed
        </text>
        {layers >= 2 &&
          EVENTS.map((e) => {
            const p = ascent(e.u);
            return (
              <g key={e.name} opacity={t >= e.u ? 1 : 0.35}>
                <line x1={p.x} x2={p.x} y1={p.y - 6} y2={p.y + 6} className="ideas-svg-gate" />
                <text x={p.x + 6} y={p.y + 20} className="ideas-svg-label">
                  {e.name}
                </text>
                <text x={p.x + 6} y={p.y + 33} className="ideas-svg-verdict" data-kind="pass">
                  Official · T+ [placeholder]
                </text>
              </g>
            );
          })}
        {layers >= 3 && (
          <>
            <polyline points={pts(booster, 0, 1)} className="ideas-svg-hair ideas-dash" fill="none" />
            {staged && (
              <circle r={4} className="ideas-dot" style={{ transform: `translate(${boost.x}px, ${boost.y}px)` }} />
            )}
            <text x={booster(0.5).x} y={booster(0.5).y - 10} textAnchor="middle" className="ideas-svg-label ideas-faint">
              Booster return — reconstructed
            </text>
            <g opacity={t >= 1 ? 1 : 0.35}>
              <text x={booster(1).x + 10} y={booster(1).y - 30} className="ideas-svg-label">
                Booster landing
              </text>
              <text x={booster(1).x + 10} y={booster(1).y - 17} className="ideas-svg-verdict" data-kind="pass">
                Official · T+ [placeholder]
              </text>
            </g>
          </>
        )}
        <circle r={staged ? 4 : 6} className="ideas-dot" style={{ transform: `translate(${ship.x}px, ${ship.y}px)` }} />
      </svg>
      <label htmlFor={id} className="mt-2 flex items-center gap-3 font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
        Time
        <input id={id} type="range" min={0} max={1} step={0.005} value={t} onChange={(e) => setT(Number(e.target.value))} className="flex-1" />
      </label>
    </figure>
  );
}
