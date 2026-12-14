"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { WorldStop } from "../stops";
import { R, goTo, nudge } from "./rail";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The only DOM over the premium scenes: a counter, the label of the stop
 * you are at (kicker, title, one real line, Open), a column of stop marks
 * and Exit. Labels come in slowly once you arrive and leave quickly when
 * you move on. Every word is the site's own (see ../stops.ts) apart from
 * the controls' names.
 */
export function Overlay({ stops, email, ready, intro, onExit, kind }: { stops: WorldStop[]; email: string; ready: boolean; intro: boolean; onExit: (i: number) => void; kind: string }) {
  const [at, setAt] = useState(-1);
  const [cur, setCur] = useState(0);
  const [moved, setMoved] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // Follow the rail (rAF, not React state per frame).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has("debug")) (window as unknown as { __pm: typeof R }).__pm = R;
    let raf = 0;
    let last = -2;
    let lastCur = -1;
    const tick = () => {
      const r = Math.round(R.p);
      const near = !R.intro && Math.abs(R.p - r) < 0.22 ? r : -1;
      if (near !== last) {
        last = near;
        setAt(near);
      }
      const c = Math.round(R.target);
      if (c !== lastCur) {
        lastCur = c;
        setCur(c);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Input: wheel, keys, swipe. During the intro any input skips it.
  useEffect(() => {
    // Listen on the whole overlay (canvas included); .pm-ui itself lets pointers through.
    const el = root.current!.parentElement!;
    const skip = () => {
      if (R.intro && R.ready) {
        R.skip = true;
        return true;
      }
      return false;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (skip()) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? window.innerHeight : 1;
      nudge(Math.max(-0.6, Math.min(0.6, (e.deltaY * unit) / 700)));
      setMoved(true);
    };
    const step = (d: number) => {
      goTo(Math.round(R.target) + d);
      setMoved(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onExit(Math.round(R.p));
        return;
      }
      const fwd = ["ArrowDown", "ArrowRight", "PageDown", " "].includes(e.key);
      const back = ["ArrowUp", "ArrowLeft", "PageUp"].includes(e.key);
      if (!fwd && !back && e.key !== "Home" && e.key !== "End") return;
      e.preventDefault();
      if (skip()) return;
      if (e.key === "Home") goTo(0);
      else if (e.key === "End") goTo(stops.length - 1);
      else step(fwd ? 1 : -1);
    };
    let y0: number | null = null;
    let acc = 0;
    const onStart = (e: TouchEvent) => {
      y0 = e.touches[0].clientY;
      acc = 0;
    };
    const onMove = (e: TouchEvent) => {
      if (y0 === null) return;
      e.preventDefault();
      const y = e.touches[0].clientY;
      acc += y0 - y;
      y0 = y;
    };
    const onEnd = () => {
      if (y0 === null) return;
      y0 = null;
      if (skip()) return;
      if (Math.abs(acc) > 40) step(acc > 0 ? 1 : -1);
    };
    const onClick = (e: MouseEvent) => {
      if ((e.target as HTMLElement).closest("a,button")) return;
      skip();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("touchstart", onStart, { passive: true });
    el.addEventListener("touchmove", onMove, { passive: false });
    el.addEventListener("touchend", onEnd);
    el.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("touchstart", onStart);
      el.removeEventListener("touchmove", onMove);
      el.removeEventListener("touchend", onEnd);
      el.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [onExit, stops.length]);

  const count = stops.filter((s) => s.place === "project").length;
  return (
    <div ref={root} className="pm-ui" data-ready={ready ? "" : undefined}>
      <div className="pm-top">
        <span className="pm-mark">{stops[0].sign}</span>
        <span className="pm-count" aria-hidden="true">
          {pad(cur + 1)} <i>/</i> {pad(stops.length)}
        </span>
        <button type="button" className="pm-exit" onClick={() => onExit(Math.round(R.p))}>
          Exit <kbd>Esc</kbd>
        </button>
      </div>

      <nav className="pm-dots" aria-label={`${kind} stops`}>
        {stops.map((s, i) => (
          <button key={s.id} type="button" aria-label={s.sign} aria-current={i === cur ? "true" : undefined} data-place={s.place} onClick={() => goTo(i)}>
            <span />
          </button>
        ))}
      </nav>

      <div className="pm-labels" aria-live="polite">
        {stops.map((s, i) => {
          const pi = stops.slice(0, i + 1).filter((x) => x.place === "project").length;
          const kicker = s.place === "project" ? `Work · ${pad(pi)} / ${pad(count)}` : s.place === "intro" ? s.sign : "";
          return (
            <section key={s.id} className="pm-label" data-place={s.place} data-in={at === i && !intro ? "" : undefined} aria-hidden={at !== i}>
              {kicker && <p className="pm-kicker">{kicker}</p>}
              <h2 className="pm-title">{s.title}</h2>
              <p className="pm-line">{s.line}</p>
              {s.place === "contact" ? (
                <a className="pm-open" href={`mailto:${email}`} tabIndex={at === i ? 0 : -1}>
                  {email}
                </a>
              ) : s.place !== "intro" ? (
                <Link className="pm-open" href={s.href} tabIndex={at === i ? 0 : -1}>
                  Open <span aria-hidden="true">→</span>
                </Link>
              ) : null}
            </section>
          );
        })}
      </div>

      <p className="pm-hint" data-show={ready && !intro && !moved && at === 0 ? "" : undefined} aria-hidden="true">
        Scroll <span>or</span> ↓
      </p>
    </div>
  );
}
