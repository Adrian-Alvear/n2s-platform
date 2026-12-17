"use client";

import { useEffect, useRef } from "react";

/**
 * K3-style moment: the project's name, set huge, sweeps across this block
 * once when it first comes into view after arriving on the page, then is
 * gone (display: none). The block's own text rises in behind it. It never
 * loops, and its box is only this text block, so it never covers an image
 * (the sculpture and the screenshot sit outside it, and it clips).
 *
 * The hidden start state applies only after hydration and only with
 * motion allowed, so without JS or with reduced motion the text just shows
 * and there is no sweep. Transform and opacity only.
 */
export function Sweep({ text, children }: { text: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.ready = "";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e?.isIntersecting) return;
        io.disconnect();
        // Two frames so the start state is committed before the run.
        requestAnimationFrame(() => requestAnimationFrame(() => (el.dataset.run = "")));
      },
      // Half the block visible inside the top two-thirds of the screen, so
      // on desktop it runs where it is seen, not at the bottom edge on load.
      { threshold: 0.5, rootMargin: "0px 0px -33% 0px" },
    );
    io.observe(el);
    const onEnd = (e: AnimationEvent) => {
      if ((e.target as Element).classList.contains("pr-sweep-type")) el.dataset.done = "";
    };
    el.addEventListener("animationend", onEnd);
    return () => {
      io.disconnect();
      el.removeEventListener("animationend", onEnd);
    };
  }, []);

  return (
    <div ref={ref} className="pr-sweep relative mt-20 overflow-clip py-6 md:mt-28">
      <div className="pr-sweep-body">{children}</div>
      <div className="pr-sweep-track pointer-events-none absolute inset-0 flex items-center" aria-hidden="true">
        <span className="pr-sweep-type font-display text-[22vw] leading-none whitespace-nowrap md:text-[13vw]">
          {text}
        </span>
      </div>
    </div>
  );
}
