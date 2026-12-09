"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { SITE } from "@/lib/site";
import { SplitHeading } from "../../motion/split-heading";
import { useNearAndIdle, useProblem, useReducedMotion, useTheme, writeProblem } from "../lib/client";
import { STATIONS } from "./stations";

/**
 * Concept 1 — PROBLEM → PRODUCT.
 *
 * The visitor types a one-line problem; it becomes a particle cluster that
 * travels the stations as the page scrolls: Conversation → Split into tasks
 * (four agent streams) → Build (the streams pack into parts) → Verify (a
 * gate; one stream is sent back once, then passes) → Ship (they merge into
 * one solid object: the same object /ideas/sculpt makes from that text).
 *
 * One canvas, sticky behind the text, lazy (scroll pause) with the kit's
 * warm-up. All motion is a pure function of scroll position: nothing renders
 * unless the page scrolls or the text changes. The text stays in this
 * browser (sessionStorage); no request carries it.
 */
const MachineCanvas = dynamic(() => import("./machine-canvas"), { ssr: false });

export function Machine() {
  const problem = useProblem();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const [stage, near] = useNearAndIdle<HTMLDivElement>();
  const [ready, setReady] = useState(false);
  const quoted = problem.trim() || "[your problem, in one line]";

  return (
    <div ref={track} className="relative">
      {/* The one canvas: pinned behind the hero and the five stations. */}
      <div
        ref={stage}
        className="mo-sculpture pointer-events-none sticky top-0 -mb-[100svh] h-svh"
        data-ready={ready ? "" : undefined}
      >
        {near && (
          <MachineCanvas
            track={track}
            problem={problem}
            theme={theme}
            reduced={reduced}
            onReady={() => setReady(true)}
          />
        )}
      </div>

      <section
        data-hero
        className="relative flex min-h-svh flex-col justify-end px-6 pt-36 pb-[14svh] md:px-12"
      >
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Concept 1 · Problem → product · rough
        </p>
        <label htmlFor="problem" className="mt-6 block max-w-2xl">
          <SplitHeading
            text="Tell us what isn’t working."
            variant="words"
            className="font-display text-5xl leading-[1.02] md:text-7xl"
          />
        </label>
        <input
          id="problem"
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={140}
          value={problem}
          onChange={(e) => writeProblem(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              document.getElementById("station-0")?.scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
            }
          }}
          placeholder="One line"
          className="ideas-input mt-10 w-full max-w-xl"
        />
        <p className="mt-3 font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
          Stays in this browser. Nothing is sent. · Enter or scroll ↓
        </p>
      </section>

      {STATIONS.map((s, i) => (
        <section
          key={s.name}
          id={`station-${i}`}
          data-station={i}
          className="relative h-[150svh] px-6 md:px-12"
        >
          <div className="ideas-caption sticky top-[56svh] max-w-md md:top-[30svh]">
            <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
              {String(i + 1).padStart(2, "0")} / 05 · {s.name}
            </p>
            <SplitHeading
              text={s.title}
              variant="words"
              className="font-display mt-4 text-3xl leading-[1.05] md:text-5xl"
            />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted md:text-base">
              {i === 0 && <span className="mb-3 block text-foreground">“{quoted}”</span>}
              {s.body}
            </p>
          </div>
        </section>
      ))}

      <section className="relative flex min-h-[80svh] flex-col justify-center border-t border-current/15 px-6 md:px-12">
        <SplitHeading
          text="Tell us what isn’t working."
          variant="words"
          className="font-display max-w-3xl text-4xl leading-[1.05] md:text-6xl"
        />
        <a
          href={`mailto:${SITE.email}`}
          className="mt-10 self-start rounded-full border border-current/30 px-5 py-3 font-mono text-xs tracking-[0.2em] uppercase hover:border-current"
        >
          Start a conversation →
        </a>
      </section>
    </div>
  );
}
