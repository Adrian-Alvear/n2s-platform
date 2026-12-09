"use client";

import { useEffect, useRef } from "react";

/**
 * A headline that assembles once as it enters the viewport. Test bench only
 * (/motion).
 *
 * Screen readers get the whole sentence from aria-label; the split pieces are
 * aria-hidden. One IntersectionObserver per heading sets `data-in` and a
 * time-based CSS transition plays (~0.9 s). The hidden start state applies
 * only after hydration (`data-ready`), so without JS the text just shows.
 */
export function SplitHeading({
  text,
  variant,
  className,
}: {
  text: string;
  variant: "letters" | "words" | "focus";
  className?: string;
}) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.dataset.ready = "";
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          el.dataset.in = "";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const words = text.split(" ");
  const count = variant === "words" ? words.length : text.replace(/ /g, "").length;
  // The whole stagger fits in ~400 ms whatever the length; each piece then
  // takes ~500 ms, so a heading settles in ~0.9 s.
  const stepMs = variant === "focus" ? 800 / count : 400 / Math.max(count - 1, 1);
  const mid = (count - 1) / 2;
  let i = 0;

  return (
    <h2
      ref={ref}
      aria-label={text}
      data-variant={variant}
      style={{ "--step": `${stepMs.toFixed(1)}ms` } as React.CSSProperties}
      className={`mo-split ${className ?? ""}`}
    >
      {words.map((word, w) => (
        <span key={w} aria-hidden="true">
          <span className="mo-word">
            {variant === "words" ? (
              <span className="mo-piece" style={{ "--i": w } as React.CSSProperties}>
                {word}
              </span>
            ) : (
              [...word].map((ch, c) => {
                const n = i++;
                // V3 staggers from the centre out.
                const order = variant === "focus" ? Math.abs(n - mid) : n;
                return (
                  <span
                    key={c}
                    className="mo-piece"
                    style={{ "--i": Math.round(order) } as React.CSSProperties}
                  >
                    {ch}
                  </span>
                );
              })
            )}
          </span>
          {w < words.length - 1 ? " " : null}
        </span>
      ))}
    </h2>
  );
}

/** Resets and replays every heading currently on screen. */
export function ReplayButton() {
  return (
    <button
      type="button"
      onClick={() => {
        const heads = [...document.querySelectorAll<HTMLElement>(".mo-split[data-in]")].filter(
          (h) => {
            const r = h.getBoundingClientRect();
            return r.bottom > 0 && r.top < window.innerHeight;
          },
        );
        heads.forEach((h) => (h.dataset.reset = ""));
        void document.body.offsetHeight; // commit the reset state
        heads.forEach((h) => delete h.dataset.reset);
      }}
      className="fixed right-6 bottom-6 z-50 rounded-full border border-current/20 px-4 py-2 font-mono text-xs tracking-[0.2em] uppercase hover:border-current/60"
    >
      Replay
    </button>
  );
}
