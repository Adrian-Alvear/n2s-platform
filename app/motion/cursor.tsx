"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Round 6 — a custom cursor for /motion only. One fixed element, moved with
 * transform by a single rAF loop that stops as soon as it has caught up.
 * States come from what is under the pointer:
 *   R1 project card → a pill with the project's name
 *   a headline      → a thin vertical text bar
 *   a button / link → shrinks and inverts
 * K1: a solid dot that inverts what is under it (mix-blend-mode:
 * difference); K2: an outlined ring with a label. Mouse-like pointers only
 * (pointer: fine); the native cursor is hidden only while this one is on,
 * and only on this page. Reduced motion: no lerp, no size easing.
 */
type State = "dot" | "pill" | "text" | "button";

function stateFor(el: Element | null): { state: State; label: string } {
  const card = el?.closest(".iris-card");
  if (card) return { state: "pill", label: card.querySelector("h3")?.textContent ?? "View" };
  if (el?.closest(".mo-split")) return { state: "text", label: "" };
  if (el?.closest("button, a")) return { state: "button", label: "" };
  return { state: "dot", label: "" };
}

export function MotionCursor() {
  const ref = useRef<HTMLDivElement>(null);
  const labelRef = useRef<HTMLSpanElement>(null);
  const [variant, setVariant] = useState<"k1" | "k2">("k1");

  useEffect(() => {
    const el = ref.current;
    const label = labelRef.current;
    if (!el || !label || !matchMedia("(pointer: fine)").matches) return;
    const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const target = { x: -100, y: -100 };
    const pos = { x: -100, y: -100 };
    let raf = 0;
    let last = 0;
    let state: State | "" = "";

    const place = () => {
      el.style.transform = `translate3d(${pos.x}px, ${pos.y}px, 0)`;
    };
    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      const k = 1 - Math.exp(-dt / 55); // light lerp, frame-rate independent
      pos.x += (target.x - pos.x) * k;
      pos.y += (target.y - pos.y) * k;
      place();
      if (Math.abs(target.x - pos.x) + Math.abs(target.y - pos.y) > 0.1) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0; // idle: the loop stops
        last = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" && e.pointerType !== "pen") return;
      target.x = e.clientX;
      target.y = e.clientY;
      el.dataset.on = "";
      const s = stateFor(e.target as Element);
      if (s.state !== state || label.textContent !== s.label) {
        state = s.state;
        el.dataset.state = s.state;
        label.textContent = s.label;
        // The pill's width animates to the label's: measured once per change.
        if (s.state === "pill") el.style.setProperty("--pill", `${label.offsetWidth + 40}px`);
      }
      if (instant) {
        pos.x = target.x;
        pos.y = target.y;
        place();
      } else if (!raf) {
        raf = requestAnimationFrame(tick);
      }
    };
    const onLeave = () => {
      delete el.dataset.on;
    };

    addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <div ref={ref} className="mo-cursor" data-variant={variant} data-state="dot" aria-hidden="true">
        <span className="mo-cursor-shape">
          <span ref={labelRef} className="mo-cursor-label" />
        </span>
      </div>
      <div
        role="group"
        aria-label="Cursor"
        className="mo-switch mo-cursor-switch fixed top-16 right-4 z-50 flex gap-1 rounded-full px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase"
      >
        {(
          [
            ["k1", "K1 Invert"],
            ["k2", "K2 Ring"],
          ] as const
        ).map(([id, text]) => (
          <button
            key={id}
            type="button"
            aria-pressed={variant === id}
            onClick={() => setVariant(id)}
            className="mo-switch-btn rounded-full px-3 py-1.5"
          >
            {text}
          </button>
        ))}
      </div>
    </>
  );
}
