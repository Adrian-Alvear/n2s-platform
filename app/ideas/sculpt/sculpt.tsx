"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState } from "react";
import { SplitHeading } from "../../motion/split-heading";
import { useNearAndIdle, useProblem, useReducedMotion, useTheme, writeProblem } from "../lib/client";
import { FINISHES, formParams, hash32, normalise } from "../lib/form";
import type { SculptApi } from "./sculpt-canvas";

/**
 * Concept 2 — YOUR PROBLEM, SCULPTED.
 *
 * As the visitor types, the object reshapes from the text itself: the text
 * is hashed (FNV-1a → a seeded PRNG) into round↔box blend, twist, surface
 * noise, proportions and one of the kit's eight finishes. Same words, same
 * object; no model, no network. "Save PNG" draws the current frame (plus
 * the text) into a file in the browser.
 */
const SculptCanvas = dynamic(() => import("./sculpt-canvas"), { ssr: false });

const label = (id: string) => FINISHES.find((f) => f.id === id)?.label ?? id;

export function Sculpt() {
  const problem = useProblem();
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [stage, near] = useNearAndIdle<HTMLDivElement>();
  const [ready, setReady] = useState(false);
  const api = useRef<SculptApi | null>(null);
  const onApi = useCallback((a: SculptApi) => {
    api.current = a;
  }, []);
  const p = useMemo(() => formParams(problem), [problem]);
  const id = hash32(normalise(problem)).toString(16).padStart(8, "0");

  const save = () => {
    const shot = api.current?.snapshot();
    const gl = stage.current?.querySelector("canvas");
    if (!shot || !gl) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = gl.width;
      c.height = gl.height;
      const g = c.getContext("2d")!;
      const css = getComputedStyle(document.documentElement);
      g.fillStyle = css.getPropertyValue("--background").trim() || "#0e0e0c";
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0);
      const pad = Math.round(c.width * 0.04);
      const size = Math.max(12, Math.round(c.width * 0.016));
      g.fillStyle = css.getPropertyValue("--foreground").trim() || "#ece8df";
      g.font = `${size}px ui-monospace, monospace`;
      g.textBaseline = "bottom";
      g.fillText((problem.trim() || "(empty)").slice(0, 90), pad, c.height - pad - size * 1.6);
      g.globalAlpha = 0.6;
      g.fillText(`#${id} · ${label(p.finish)}`, pad, c.height - pad);
      c.toBlob((b) => {
        if (!b) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = `problem-${id}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      }, "image/png");
    };
    img.src = shot;
  };

  const rows: [string, string][] = [
    ["Form", `${Math.round(p.blend * 100)}% boxy`],
    ["Twist", `${p.twist.toFixed(2)} rad`],
    ["Noise", p.noise.toFixed(2)],
    ["Height", `${p.stretch.toFixed(2)}×`],
    ["Finish", label(p.finish)],
  ];

  return (
    <div className="mx-auto grid min-h-svh max-w-7xl grid-rows-[auto_1fr] gap-8 px-6 pt-32 pb-16 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:grid-rows-1 md:items-center md:px-12 md:pt-24">
      <div className="order-2 md:order-1">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Concept 2 · Your problem, sculpted · rough
        </p>
        <SplitHeading
          text="Turning a problem you can describe into something you can use."
          variant="words"
          className="font-display mt-6 text-4xl leading-[1.04] md:text-5xl"
        />
        <label htmlFor="sculpt-problem" className="mt-10 block font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Tell us what isn’t working.
        </label>
        <input
          id="sculpt-problem"
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={140}
          value={problem}
          onChange={(e) => writeProblem(e.target.value)}
          placeholder="One line"
          className="ideas-input mt-3 w-full"
        />
        <p className="mt-3 font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
          Same words, same object. Stays in this browser; nothing is sent.
        </p>
        <dl className="tabular mt-8 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 border-t border-current/15 pt-5 text-xs">
          <dt className="text-muted">ID</dt>
          <dd>#{id}</dd>
          {rows.map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button
          type="button"
          onClick={save}
          disabled={!ready}
          className="mt-8 rounded-full border border-current/30 px-5 py-3 font-mono text-xs tracking-[0.2em] uppercase hover:border-current disabled:opacity-40"
        >
          Save PNG
        </button>
      </div>
      <div
        ref={stage}
        className="mo-sculpture relative order-1 h-[46svh] md:order-2 md:h-[78svh]"
        data-ready={ready ? "" : undefined}
        data-cursor-label="Your object"
      >
        {near && (
          <SculptCanvas
            text={problem}
            theme={theme}
            reduced={reduced}
            onReady={() => setReady(true)}
            onApi={onApi}
          />
        )}
      </div>
    </div>
  );
}
