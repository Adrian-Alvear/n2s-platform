"use client";

import { useEffect, useRef } from "react";

/**
 * A headline that assembles as it scrolls into view. Lab only (/lab).
 *
 * Screen readers get the whole sentence from aria-label; the split pieces are
 * aria-hidden. Where the browser supports `animation-timeline: view()` the
 * motion is pure CSS and scroll-driven; elsewhere an IntersectionObserver
 * flips `data-in` and a CSS transition plays once. The hidden start state only
 * applies after hydration (`data-ready`), so without JS the text just shows.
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
    // Scroll-driven CSS handles it; no observer needed.
    if (CSS.supports("animation-timeline: view()")) return;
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
  let i = 0;
  // V3 staggers from the centre out.
  const mid = text.replace(/ /g, "").length / 2;

  return (
    <h2
      ref={ref}
      aria-label={text}
      data-variant={variant}
      className={`lab-split ${className ?? ""}`}
    >
      {words.map((word, w) => (
        <span key={w} aria-hidden="true">
          <span className="lab-word">
            {variant === "words" ? (
              <span className="lab-piece" style={{ "--i": w } as React.CSSProperties}>
                {word}
              </span>
            ) : (
              [...word].map((ch, c) => {
                const n = i++;
                const order = variant === "focus" ? Math.abs(n - mid) : n;
                return (
                  <span
                    key={c}
                    className="lab-piece"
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
