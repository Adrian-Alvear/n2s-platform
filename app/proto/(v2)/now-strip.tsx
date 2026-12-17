"use client";

import { useEffect, useState } from "react";
import { useLayers } from "./layers";

/**
 * Layer 5 — the Now strip. A slim mono bar across the top. There is no live
 * data source yet, so the status items are SAMPLE text, labelled [sample]
 * on the bar itself; nothing here claims to be real. The one real value is
 * the visitor's own local time. Static: no ticker, no pulse.
 */
const SAMPLE = ["3 agents running", "brief sent 07:00"];

function useClock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const fmt = () =>
      setNow(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false }));
    fmt();
    const id = setInterval(fmt, 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function NowStrip() {
  const { now } = useLayers();
  const clock = useClock();
  if (!now) return null;
  return (
    <div
      role="status"
      aria-label="Now, sample status, not live data"
      className="pr-now fixed inset-x-0 top-0 z-[60] flex h-7 items-center gap-4 overflow-hidden px-4 font-mono text-[0.62rem] tracking-[0.18em] whitespace-nowrap uppercase"
    >
      <span className="text-[var(--mo-accent)]">Now</span>
      <span className="pr-now-tag rounded-sm px-1.5 py-0.5">[sample]</span>
      {SAMPLE.map((s) => (
        <span key={s} className="text-muted">
          · {s}
        </span>
      ))}
      {clock && <span className="ml-auto hidden text-muted sm:inline">your time {clock}</span>}
    </div>
  );
}
