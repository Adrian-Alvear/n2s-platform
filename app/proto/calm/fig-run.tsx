"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Fig. 01 — a mock AXA run panel. ILLUSTRATIVE: not a capture, no live data;
 * the panel says so on its face. The rows are real project names from the
 * registry and the three states are the ones AXA's own copy describes
 * (plan, working, checked).
 *
 * Layout A's one moment: when the figure first comes into view, each row
 * ticks over once, plan → working → checked, staggered, and then nothing
 * moves again. Server-rendered at "plan"; reduced motion jumps straight to
 * the final state. Only text and one small dot change; no transforms.
 */
const STEPS = ["plan", "working", "checked"] as const;
type Step = 0 | 1 | 2;

export function FigRun({ rows }: { rows: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<Step[]>(() => rows.map(() => 0));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const timers: number[] = [];
    const finish = () => setState(rows.map(() => 2));
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      finish();
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        rows.forEach((_, r) => {
          ([1, 2] as const).forEach((s) => {
            timers.push(
              window.setTimeout(
                () => setState((prev) => prev.map((v, i) => (i === r ? s : v))),
                700 + r * 650 + (s - 1) * 1100,
              ),
            );
          });
        });
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
    };
  }, [rows]);

  return (
    <div ref={ref} className="calm-fig font-mono text-xs">
      <div className="calm-fig-head flex items-center justify-between px-4 py-3">
        <span className="tracking-[0.2em] uppercase">AXA · sessions</span>
        <span className="calm-tag rounded-sm px-1.5 py-0.5 tracking-[0.15em] uppercase">illustrative</span>
      </div>
      <ul>
        {rows.map((name, r) => {
          const s = state[r] ?? 0;
          return (
            <li key={name} className="calm-fig-row flex items-center justify-between px-4 py-3.5">
              <span>{name}</span>
              <span className="flex items-center gap-2" data-step={STEPS[s]}>
                <span aria-hidden="true" className="calm-dot" />
                <span className="w-16 text-right">{STEPS[s]}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
