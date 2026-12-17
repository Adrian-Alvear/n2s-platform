"use client";

import { useEffect, useState } from "react";

const WORDS = ["Plans.", "Builds.", "Checks.", "Ships."];

/**
 * C's one moment: the headline shows one word at a time, slowly, once —
 * Plans. Builds. Checks. Ships. — then settles on the whole line and never
 * moves again. Opacity only. The full line is in the server HTML (and is
 * the accessible name throughout); reduced motion keeps it as is.
 */
export function Cycle() {
  const [k, setK] = useState(-1); // -1: the settled full line
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers: number[] = [];
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the one-time cycle on mount
    setK(0);
    WORDS.forEach((_, i) => i > 0 && timers.push(window.setTimeout(() => setK(i), i * 1400)));
    timers.push(window.setTimeout(() => setK(-1), WORDS.length * 1400));
    return () => timers.forEach(clearTimeout);
  }, []);

  return (
    <h1 aria-label={WORDS.join(" ")} className="font-display text-4xl leading-[1.08] md:text-6xl">
      <span aria-hidden="true" key={k} className="calm-cycle inline-block">
        {k < 0 ? WORDS.join(" ") : WORDS[k]}
      </span>
    </h1>
  );
}

/** The email with a quiet Copy → "Copied" confirmation. */
export function CopyEmail({ email }: { email: string }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return;
    const t = window.setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(t);
  }, [done]);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <a href={`mailto:${email}`} className="break-all underline decoration-current/30 underline-offset-4 hover:decoration-current">
        {email}
      </a>
      <button
        type="button"
        onClick={() => {
          void navigator.clipboard?.writeText(email).then(() => setDone(true), () => {});
        }}
        className="font-mono text-xs tracking-[0.2em] text-muted uppercase hover:text-current"
      >
        <span aria-live="polite">{done ? "Copied" : "Copy"}</span>
      </button>
    </span>
  );
}
