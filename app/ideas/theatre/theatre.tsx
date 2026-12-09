"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useProblem, useReducedMotion } from "../lib/client";
import { BEATS, type Choice, END, frame, GATE_X, HOLD, LANE_Y, TRACK } from "./timeline";

/**
 * Concept 3 — AGENT THEATRE. An illustrative replay of the AXA flow, not
 * real data: a task card enters, the commander splits it into three lanes,
 * the lanes work, the verify gate sends one back once, all pass, and a
 * "needs you" moment asks one yes/no for a one-way decision.
 *
 * DOM only, no canvas. timeline.ts is a pure function of time; this player
 * applies it with transform / opacity (and a few text swaps), in one rAF
 * loop that runs only while playing and on screen. Scrub bar + play/pause.
 * Reduced motion: no tweening; play steps through still frames, and the
 * scrub bar moves between them.
 */
const fmt = (t: number) => `${t.toFixed(1).padStart(4, "0")} s`;

export function Theatre() {
  const reduced = useReducedMotion();
  const problem = useProblem();
  const root = useRef<HTMLDivElement>(null);
  const scrub = useRef<HTMLInputElement>(null);
  const clock = useRef<HTMLSpanElement>(null);
  const t = useRef(0);
  const size = useRef({ w: 1, h: 1 });
  const nodes = useRef(new Map<string, HTMLElement>());
  const [playing, setPlaying] = useState(false);
  const [choice, setChoice] = useState<Choice>(null);
  const [beat, setBeat] = useState(0);
  const choiceRef = useRef<Choice>(null);
  const beatRef = useRef(0);
  useEffect(() => {
    choiceRef.current = choice;
  }, [choice]);

  /** Write one frame to the DOM. */
  const apply = useCallback(() => {
    const el = root.current;
    if (!el) return;
    // Nodes are looked up once, then cached for every later frame.
    const cache = nodes.current;
    const q = (k: string) => {
      let n = cache.get(k);
      if (!n) {
        n = el.querySelector<HTMLElement>(`[data-k="${k}"]`)!;
        cache.set(k, n);
      }
      return n;
    };
    const { w, h } = size.current;
    const f = frame(t.current, choiceRef.current);
    const place = (k: string, b: { x: number; y: number; o: number; s: number }) => {
      const n = q(k);
      n.style.transform = `translate3d(${(b.x * w).toFixed(1)}px, ${(b.y * h).toFixed(1)}px, 0) scale(${b.s})`;
      n.style.opacity = b.o.toFixed(3);
    };
    place("card", f.card);
    q("cmd-line").style.transform = `scaleX(${f.commander.draw})`;
    q("cmd-label").style.opacity = f.commander.o.toFixed(3);
    f.lanes.forEach((l, i) => {
      place(`token-${i}`, l.token);
      q(`label-${i}`).style.opacity = l.intro.toFixed(3);
      q(`track-${i}`).style.transform = `scaleX(${l.intro})`;
      q(`bar-${i}`).style.transform = `scaleX(${l.intro > 0.99 ? l.progress : 0})`;
      const s = q(`state-${i}`);
      const text = l.state === "idle" ? "" : l.state;
      if (s.textContent !== text) s.textContent = text;
      s.dataset.state = l.state;
    });
    q("gate-line").style.transform = `scaleY(${f.gate.draw})`;
    q("gate-label").style.opacity = f.gate.draw.toFixed(3);
    const d = q("decision");
    d.style.opacity = f.decision.o.toFixed(3);
    d.style.transform = `translate(-50%, -50%) scale(${f.decision.s})`;
    const o = q("outcome");
    o.style.opacity = f.outcome.o.toFixed(3);
    o.style.transform = `translate(-50%, calc(-50% + ${(f.outcome.y * h).toFixed(1)}px))`;
    if (scrub.current && document.activeElement !== scrub.current) {
      scrub.current.value = reduced
        ? String(Math.max(0, BEATS.findIndex((b) => b.still >= t.current - 1e-6)))
        : String(Math.round(t.current * 100));
    }
    if (clock.current) clock.current.textContent = fmt(t.current);
    if (f.beat !== beatRef.current) {
      beatRef.current = f.beat;
      setBeat(f.beat);
    }
  }, [reduced]);

  // Size, first frame, and a resize keeps positions right.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    if (reduced) t.current = BEATS[0].still;
    const ro = new ResizeObserver(([e]) => {
      size.current = { w: e!.contentRect.width, h: e!.contentRect.height };
      apply();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [apply, reduced]);

  // Autoplay once on first view (not with reduced motion); pause off screen.
  const visible = useRef(false);
  const autoplayed = useRef(false);
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      visible.current = !!e?.isIntersecting;
      if (visible.current && !autoplayed.current && !reduced) {
        autoplayed.current = true;
        setPlaying(true);
      }
    });
    io.observe(el);
    return () => io.disconnect();
  }, [reduced]);

  // The loop. Tweened: rAF while playing and visible. Reduced: one still
  // frame per beat, swapped (not animated) every 1.8 s.
  useEffect(() => {
    if (!playing) return;
    if (reduced) {
      const id = setInterval(() => {
        const next = BEATS.find((b) => b.still > t.current + 1e-6);
        if (!next || (next.still > HOLD && choiceRef.current === null)) {
          setPlaying(false);
          return;
        }
        t.current = next.still;
        apply();
      }, 1800);
      return () => clearInterval(id);
    }
    let raf = 0;
    let last = 0;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      if (visible.current) {
        t.current = Math.min(END, t.current + dt);
        if (choiceRef.current === null && t.current >= HOLD) {
          t.current = HOLD;
          apply();
          setPlaying(false);
          return;
        }
        apply();
        if (t.current >= END) {
          setPlaying(false);
          return;
        }
      } else {
        last = 0;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, reduced, apply]);

  const toggle = () => {
    if (!playing && t.current >= END - 1e-3) {
      t.current = 0;
      choiceRef.current = null;
      setChoice(null);
      if (reduced) t.current = BEATS[0].still;
      apply();
    }
    setPlaying((p) => !p);
  };

  const answer = (c: "yes" | "no") => {
    choiceRef.current = c;
    setChoice(c);
    if (reduced) {
      t.current = END;
      apply();
    } else setPlaying(true);
  };

  const onScrub = (v: number) => {
    setPlaying(false);
    t.current = reduced ? BEATS[v]!.still : v / 100;
    if (t.current < HOLD) {
      choiceRef.current = null;
      setChoice(null);
    }
    apply();
  };

  const asking = beat === 4 && choice === null;
  const task = problem.trim() || "[a one-line problem]";

  return (
    <div className="mx-auto max-w-6xl px-6 pt-36 pb-20 md:px-12 md:pt-24">
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Concept 3 · Agent theatre · rough
        </p>
        <p className="ideas-tag font-mono text-[0.65rem] tracking-[0.2em] uppercase">
          Illustrative replay — not real data
        </p>
      </div>

      <div ref={root} className="ideas-stage relative mt-6" data-reduced={reduced ? "" : undefined}>
        {/* Static furniture: positioned once, never animated except DRAW. */}
        <span data-k="cmd-label" className="ideas-label" style={{ left: "50%", top: "24%", translate: "-50% -100%" }}>
          Commander
        </span>
        <span data-k="cmd-line" className="ideas-hair" style={{ left: "20%", width: "48%", top: "27%" }} />
        <span data-k="gate-label" className="ideas-label" style={{ left: `${GATE_X * 100}%`, top: "33%", translate: "-50% -100%" }}>
          Verify gate
        </span>
        <span
          data-k="gate-line"
          className="ideas-gate"
          style={{ left: `${GATE_X * 100}%`, top: "35%", height: "42%" }}
        />
        {LANE_Y.map((y, i) => (
          <Fragment key={i}>
            <span data-k={`label-${i}`} className="ideas-label" style={{ left: "3%", top: `${y * 100}%`, translate: "0 -50%" }}>
              Session {i + 1}
            </span>
            <span
              data-k={`track-${i}`}
              className="ideas-hair"
              style={{ left: `${TRACK.x0 * 100}%`, width: `${(TRACK.x1 - TRACK.x0) * 100}%`, top: `${y * 100}%` }}
            />
            <span
              data-k={`bar-${i}`}
              className="ideas-bar"
              style={{ left: `${TRACK.x0 * 100}%`, width: `${(TRACK.x1 - TRACK.x0) * 100}%`, top: `${y * 100}%` }}
            />
            <span data-k={`state-${i}`} className="ideas-state" style={{ left: "80%", top: `${y * 100 + 4}%` }} aria-live="off" />
            <span data-k={`token-${i}`} className="ideas-token" aria-hidden="true" />
          </Fragment>
        ))}

        {/* Moving: the task card. */}
        <div data-k="card" className="ideas-card">
          <span className="block font-mono text-[0.6rem] tracking-[0.2em] text-muted uppercase">Task</span>
          <span className="mt-1 block truncate">{task}</span>
        </div>

        {/* The one question. */}
        <div data-k="decision" className="ideas-decision" style={{ left: "50%", top: "88%" }}>
          <span className="font-mono text-[0.6rem] tracking-[0.2em] text-[var(--mo-accent)] uppercase">Needs you</span>
          <span className="text-sm md:text-base">Ship to main?</span>
          <span className="flex gap-2">
            {(["yes", "no"] as const).map((c) => (
              <button
                key={c}
                type="button"
                disabled={!asking}
                onClick={() => answer(c)}
                className="mo-switch-btn rounded-full border border-current/30 px-4 py-1.5 font-mono text-xs tracking-[0.15em] uppercase disabled:opacity-40"
              >
                {c}
              </button>
            ))}
          </span>
        </div>
        <div data-k="outcome" className="ideas-outcome" style={{ left: "50%", top: "88%" }} aria-hidden={choice === null}>
          {choice === "no" ? "Held. Nothing shipped." : "Shipped."}
        </div>
      </div>

      {/* Transport. */}
      <div className="mt-5 flex items-center gap-4">
        <button
          type="button"
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play"}
          className="mo-switch-btn w-20 rounded-full border border-current/30 py-2 font-mono text-xs tracking-[0.15em] uppercase"
        >
          {playing ? "Pause" : "Play"}
        </button>
        <input
          ref={scrub}
          type="range"
          aria-label="Scrub the replay"
          min={0}
          max={reduced ? BEATS.length - 1 : END * 100}
          step={1}
          defaultValue={0}
          onInput={(e) => onScrub(Number((e.target as HTMLInputElement).value))}
          className="ideas-scrub flex-1"
        />
        <span ref={clock} className="tabular w-16 text-right text-xs text-muted">
          {fmt(0)}
        </span>
      </div>

      {/* The beat's caption: copy quoted from the repo (lib/work-data.ts —
          AXA; lib/site.ts — PRINCIPLES). */}
      <div className="mt-10 grid gap-2 md:grid-cols-[10rem_1fr]" aria-live="polite">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          {String(beat + 1).padStart(2, "0")} · {BEATS[beat]!.name}
        </p>
        <p className="max-w-2xl text-lg leading-snug md:text-2xl">{BEATS[beat]!.text}</p>
      </div>
    </div>
  );
}
