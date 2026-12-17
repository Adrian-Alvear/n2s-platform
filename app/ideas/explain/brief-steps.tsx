"use client";

import { useState } from "react";
import { Cap } from "./frame";

export type BriefStep = { name: string; text: string };

/** The sources the repo lists (lib/work-data.ts, built[0]). */
const SOURCES = ["Weather", "Calendar", "RSS news", "Next launch", "GitHub", "AXA report"];
/** Illustrative: which source is down in this replay. */
const DOWN = 3;

const COL = { src: 120, writer: 360, format: 540, out: 710 };
const srcY = (i: number) => 30 + i * 40;

/** Where packet i sits at step s (one small motion per step). */
function packet(s: number, i: number): { x: number; y: number; o: number } {
  if (s === 0) return { x: COL.src + 104, y: srcY(i), o: i === DOWN ? 0 : 1 };
  if (s === 1) return { x: COL.writer, y: 130 + (i - 2.5) * 6, o: i === DOWN ? 0 : 1 };
  if (s === 2) return { x: COL.format, y: 130 + (i - 2.5) * 6, o: i === DOWN ? 0 : 1 };
  // Send: two copies leave — Telegram and the web page.
  return i < 3 ? { x: COL.out - 40, y: 90, o: i === 0 ? 1 : 0 } : { x: COL.out - 40, y: 175, o: i === 4 ? 1 : 0 };
}

/**
 * (d) After "The Secret Lives of Data" (Raft): Next / Back, one small
 * motion and one caption per step. The diagram is SVG; packets move with
 * a CSS transform transition (none with reduced motion, so each step is a
 * still view). Which source is down is illustrative.
 */
export function BriefSteps({ steps }: { steps: BriefStep[] }) {
  const [s, setS] = useState(0);
  const active = (k: number) => (s === k ? "" : undefined);
  return (
    <div>
      <div className="ideas-panel">
        <svg viewBox="0 0 800 270" className="ideas-svg w-full" role="img" aria-label={`Step ${s + 1}: ${steps[s]!.name}`}>
          <g data-on={active(0)} className="ideas-group">
            {SOURCES.map((name, i) => (
              <g key={name}>
                <rect x={COL.src - 90} y={srcY(i) - 13} width={180} height={26} rx={13} className="ideas-svg-box" />
                <text x={COL.src} y={srcY(i) + 4} textAnchor="middle" className="ideas-svg-label">
                  {i === DOWN ? `couldn’t reach ${name}` : name}
                </text>
              </g>
            ))}
          </g>
          <g data-on={active(1)} className="ideas-group">
            <rect x={COL.writer - 70} y={100} width={140} height={60} rx={8} className="ideas-svg-box" />
            <text x={COL.writer} y={126} textAnchor="middle" className="ideas-svg-label">
              Claude
            </text>
            <text x={COL.writer} y={144} textAnchor="middle" className="ideas-svg-label ideas-faint">
              or the template
            </text>
          </g>
          <g data-on={active(2)} className="ideas-group">
            <rect x={COL.format - 60} y={100} width={120} height={60} rx={8} className="ideas-svg-box" />
            <text x={COL.format} y={126} textAnchor="middle" className="ideas-svg-label">
              Markdown subset
            </text>
            <text x={COL.format} y={144} textAnchor="middle" className="ideas-svg-label ideas-faint">
              → two renderers
            </text>
          </g>
          <g data-on={active(3)} className="ideas-group">
            <rect x={COL.out - 30} y={72} width={100} height={36} rx={8} className="ideas-svg-box" />
            <text x={COL.out + 20} y={95} textAnchor="middle" className="ideas-svg-label">
              Telegram
            </text>
            <rect x={COL.out - 30} y={157} width={100} height={36} rx={8} className="ideas-svg-box" />
            <text x={COL.out + 20} y={180} textAnchor="middle" className="ideas-svg-label">
              Web page
            </text>
          </g>
          {SOURCES.map((_, i) => {
            const p = packet(s, i);
            return (
              <circle
                key={i}
                r={5}
                className="ideas-dot ideas-move"
                style={{ transform: `translate(${p.x}px, ${p.y}px)`, opacity: p.o }}
              />
            );
          })}
        </svg>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-[12rem_1fr]">
        <div className="flex items-center gap-2">
          <button type="button" className="ideas-btn" onClick={() => setS((v) => Math.max(0, v - 1))} disabled={s === 0}>
            Back
          </button>
          <button type="button" className="ideas-btn" onClick={() => setS((v) => Math.min(steps.length - 1, v + 1))} disabled={s === steps.length - 1}>
            Next
          </button>
        </div>
        <div aria-live="polite">
          <Cap>
            {s + 1} / {steps.length} · {steps[s]!.name}
          </Cap>
          <p className="mt-2 max-w-2xl text-base leading-relaxed md:text-lg">{steps[s]!.text}</p>
        </div>
      </div>
    </div>
  );
}
