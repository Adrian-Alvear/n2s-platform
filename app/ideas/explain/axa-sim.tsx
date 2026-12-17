"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useReducedMotion } from "../lib/client";
import { Cap } from "./frame";
import { createSim, finished, GEO, LANES, position, type Sim, step, TASKS } from "./axa-model";

/**
 * (a) After samwho.dev's load-balancing posts: tasks are dots, the
 * commander hands them to session lanes, the verify gate passes them or
 * sends one back once. Play / speed / Reset / "fail a session"; nothing
 * moves until Play. Positions are written to the SVG by one rAF loop that
 * runs only while playing. Reduced motion: Play becomes "Step", one second
 * of the run per press, no tweening.
 *
 * (b) After Bostock's run traces: when the run ends, a compact strip draws
 * one row per session — work, the bounce, the rework.
 */
export function AxaSim() {
  const reduced = useReducedMotion();
  const sim = useRef<Sim>(createSim());
  const svg = useRef<SVGSVGElement>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [failing, setFailing] = useState(false);
  const [done, setDone] = useState<Sim | null>(null);
  const [answer, setAnswer] = useState<"yes" | "no" | null>(null);

  const draw = useCallback(() => {
    const s = sim.current;
    const root = svg.current;
    if (!root) return;
    root.querySelectorAll<SVGCircleElement>("[data-dot]").forEach((c) => {
      const d = s.dots[Number(c.dataset.dot)];
      if (!d) {
        c.style.opacity = "0";
        return;
      }
      const p = position(s, d);
      c.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      c.style.opacity = "1";
      if (d.bounced) c.dataset.bounced = "";
      else delete c.dataset.bounced;
    });
    const v = root.querySelector<SVGTextElement>("[data-verdict]")!;
    const recent = s.verdict && s.time - s.verdict.at < 0.8 ? s.verdict.kind : null;
    const text = recent === "back" ? "sent back — no check run" : recent === "pass" ? "checked ✓" : "";
    if (v.textContent !== text) v.textContent = text;
    v.dataset.kind = recent ?? "";
    root.querySelector("[data-count]")!.textContent = `${s.passed} / ${TASKS} checked`;
    if (finished(s)) {
      setPlaying(false);
      setDone({ ...s, trace: s.trace.map((x) => ({ ...x })) });
    }
  }, []);

  useEffect(() => {
    if (!playing || reduced) return;
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      step(sim.current, dt * speed);
      draw();
      if (!finished(sim.current)) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, speed, draw]);

  useEffect(() => {
    sim.current.failing[1] = failing;
  }, [failing]);

  const reset = () => {
    sim.current = createSim(failing);
    setPlaying(false);
    setDone(null);
    setAnswer(null);
    draw();
  };

  const play = () => {
    if (finished(sim.current)) return;
    if (reduced) {
      step(sim.current, 1);
      draw();
    } else setPlaying((p) => !p);
  };

  return (
    <div>
      <div className="ideas-panel">
        <svg ref={svg} viewBox="0 0 800 300" className="ideas-svg w-full" role="img" aria-label="Tasks flowing from the commander through three session lanes to a verify gate">
          <circle cx={GEO.commander.x} cy={GEO.commander.y} r={16} className="ideas-node" />
          <text x={GEO.commander.x} y={GEO.commander.y + 34} textAnchor="middle" className="ideas-svg-label">
            Commander
          </text>
          {Array.from({ length: LANES }, (_, l) => (
            <g key={l}>
              <line x1={GEO.workX0} x2={GEO.workX1} y1={GEO.laneY(l)} y2={GEO.laneY(l)} className="ideas-svg-hair" />
              <text x={GEO.workX0} y={GEO.laneY(l) - 14} className="ideas-svg-label" data-fail={failing && l === 1 ? "" : undefined}>
                Session {l + 1}
                {failing && l === 1 ? " — skips its check" : ""}
              </text>
            </g>
          ))}
          <line x1={GEO.gateX} x2={GEO.gateX} y1={36} y2={262} className="ideas-svg-gate" />
          <text x={GEO.gateX} y={26} textAnchor="middle" className="ideas-svg-label">
            Verify gate
          </text>
          <text x={GEO.gateX} y={284} textAnchor="middle" className="ideas-svg-verdict" data-verdict="" />
          <text x={706} y={86} textAnchor="middle" className="ideas-svg-label" data-count="">
            0 / {TASKS} checked
          </text>
          {Array.from({ length: TASKS }, (_, i) => (
            <circle key={i} data-dot={i} r={6} className="ideas-dot" />
          ))}
        </svg>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={play} className="ideas-btn" disabled={!!done}>
          {reduced ? "Step +1 s" : playing ? "Pause" : "Play"}
        </button>
        <button type="button" onClick={reset} className="ideas-btn">
          Reset
        </button>
        {!reduced && (
          <label className="flex items-center gap-2 font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
            Speed
            <input type="range" min={0.5} max={3} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
            <span className="tabular w-8">{speed}×</span>
          </label>
        )}
        <label className="flex items-center gap-2 font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
          <input type="checkbox" checked={failing} onChange={(e) => setFailing(e.target.checked)} />
          Fail a session (2 skips its check)
        </label>
      </div>

      {done && (
        <div className="mt-10">
          <div className="ideas-ask">
            <span className="font-mono text-[0.6rem] tracking-[0.2em] text-[var(--mo-accent)] uppercase">Needs you</span>
            <span>Ship to main?</span>
            {answer === null ? (
              (["yes", "no"] as const).map((c) => (
                <button key={c} type="button" onClick={() => setAnswer(c)} className="ideas-btn">
                  {c}
                </button>
              ))
            ) : (
              <span className="font-mono text-xs tracking-[0.15em] uppercase">{answer === "yes" ? "Shipped." : "Held. Nothing shipped."}</span>
            )}
          </div>
          <Trace sim={done} />
        </div>
      )}
    </div>
  );
}

/** (b) The run trace: one row per session, drawn once the run has ended. */
function Trace({ sim }: { sim: Sim }) {
  const x0 = 90;
  const w = 690;
  const total = sim.time || 1;
  const x = (t: number) => x0 + (t / total) * w;
  return (
    <figure className="mt-10">
      <Cap>Run trace — after the run ends · one row per session · illustrative timings</Cap>
      <svg viewBox={`0 0 800 ${LANES * 26 + 26}`} className="ideas-svg mt-3 w-full" role="img" aria-label="Run trace: work per session over time, with any task sent back and reworked">
        {Array.from({ length: LANES }, (_, l) => (
          <text key={l} x={0} y={l * 26 + 17} className="ideas-svg-label">
            Session {l + 1}
          </text>
        ))}
        {sim.trace.map((s, i) => (
          <rect
            key={i}
            x={x(s.start)}
            y={s.lane * 26 + 6}
            width={Math.max(2, x(s.end) - x(s.start) - 2)}
            height={14}
            rx={2}
            className={s.rework ? "ideas-trace-rework" : "ideas-trace-work"}
          >
            <title>{`Task ${s.task + 1}${s.rework ? " (rework)" : ""}`}</title>
          </rect>
        ))}
        {sim.bounces.map((b, i) => (
          <text key={i} x={x(b.at)} y={b.lane * 26 + 4} textAnchor="middle" className="ideas-svg-verdict" data-kind="back">
            ↩
          </text>
        ))}
        <line x1={x0} x2={x0 + w} y1={LANES * 26 + 8} y2={LANES * 26 + 8} className="ideas-svg-hair" />
        <text x={x0 + w} y={LANES * 26 + 22} textAnchor="end" className="ideas-svg-label">
          time →
        </text>
      </svg>
      <p className="mt-2 text-xs text-muted">
        Filled: work. Outlined: work after being sent back. ↩: the gate sending a task back.
      </p>
    </figure>
  );
}
