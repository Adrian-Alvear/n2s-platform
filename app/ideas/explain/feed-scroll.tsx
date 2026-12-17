"use client";

import { useEffect, useRef, useState } from "react";
import { Cap } from "./frame";
import { bigStories, included, ITEMS, ranked, score, STEPS, why } from "./feed-model";

const ROW = 34;

/**
 * (e) After MLU-Explain: one persistent diagram (a ranked list), and each
 * scroll section turns on one more rule. Rows move to their new rank with
 * a transform transition and bars rescale (scaleX); excluded items fade.
 * Reduced motion: the same views, swapped without transitions. The scroll
 * position is the only pace.
 */
export function FeedScroll({ captions }: { captions: string[] }) {
  const [step, setStep] = useState(0);
  const sections = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const els = [...(sections.current?.querySelectorAll<HTMLElement>("[data-step]") ?? [])];
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setStep(Number((e.target as HTMLElement).dataset.step));
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const order = ranked(step);
  const big = bigStories();
  const rank = new Map(order.map((it, i) => [it.id, i]));

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_1fr]">
      <div className="ideas-sticky-fig md:order-2">
        <div className="ideas-panel p-4">
          <Cap>
            Rules on: {STEPS.slice(0, step + 1).join(" · ")}
          </Cap>
          <div className="relative mt-3" style={{ height: ITEMS.length * ROW }} aria-label="Illustrative ranked feed">
            {ITEMS.map((it) => {
              const s = score(it, step);
              const out = !included(it);
              return (
                <div
                  key={it.id}
                  className="ideas-feed-row ideas-move"
                  style={{ transform: `translateY(${rank.get(it.id)! * ROW}px)`, opacity: out ? 0.15 : 1 }}
                >
                  <span className="w-16 shrink-0 text-sm">[item {it.id}]</span>
                  <span className="w-20 shrink-0 font-mono text-[0.6rem] tracking-[0.1em] text-muted uppercase">{it.source}</span>
                  <span className="ideas-bar-track">
                    <span className="ideas-bar-fill ideas-move" style={{ transform: `scaleX(${out ? 0 : s / 100})` }} />
                  </span>
                  <span className="tabular w-8 shrink-0 text-right text-xs">{out ? "—" : s}</span>
                  {step >= 5 && it.story && big.has(it.story) && (
                    <span className="font-mono text-[0.55rem] tracking-[0.1em] text-[var(--mo-accent)] uppercase">3+ sources</span>
                  )}
                </div>
              );
            })}
          </div>
          {step >= 6 && (
            <ul className="mt-3 space-y-1 border-t border-current/15 pt-3 text-xs text-muted">
              {order.filter(included).slice(0, 3).map((it) => (
                <li key={it.id}>
                  <span className="text-foreground">[item {it.id}]</span> — {why(it)}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <div ref={sections} className="md:order-1">
        {STEPS.map((name, i) => (
          <section key={name} data-step={i} className="flex min-h-[70svh] flex-col justify-center py-10">
            <Cap>
              {i + 1} / {STEPS.length} · {name}
            </Cap>
            <p className="mt-3 max-w-md text-base leading-relaxed md:text-lg" data-on={step === i ? "" : undefined}>
              {captions[i]}
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
