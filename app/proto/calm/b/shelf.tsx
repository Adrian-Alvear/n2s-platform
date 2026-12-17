"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export type ShelfItem = {
  slug: string;
  title: string;
  summary: string;
  year: number;
  status: string;
  statusNote?: string;
  problem: string;
  built: string[];
  stack: string[];
};

/**
 * B — one project at a time, Stripe Press-style. "n of 7" counter, a still
 * typographic cover, and a [+] that opens the details. Keys: ← → to step,
 * 1–7 to jump, Esc to close the details (or, when closed, back to the
 * first project). Switching is instant on purpose; the one moment is the
 * expand: the details rise a short way and fade in, the + turns to ×.
 * Reduced motion: instant.
 */
export function Shelf({ items }: { items: ShelfItem[] }) {
  const [i, setI] = useState(0);
  const [open, setOpen] = useState(false);
  const n = items.length;
  const go = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, [contenteditable]")) return;
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === "Escape") {
        if (open) setOpen(false);
        else go(0);
      } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) go(Number(e.key) - 1);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [i, n, open, go]);

  const p = items[i]!;
  const detailsId = `shelf-details-${p.slug}`;

  return (
    <div>
      <div className="flex items-center justify-between font-mono text-xs tracking-[0.2em] uppercase">
        <p aria-live="polite">
          {i + 1} of {n}
        </p>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous project" onClick={() => go(i - 1)} className="calm-key">
            ←
          </button>
          <button type="button" aria-label="Next project" onClick={() => go(i + 1)} className="calm-key">
            →
          </button>
        </div>
      </div>

      <article className="mt-6 grid gap-10 md:grid-cols-[minmax(0,22rem)_1fr] md:gap-14">
        {/* The cover: type only, like a book on a shelf. */}
        <div className="calm-cover flex aspect-[3/4] flex-col justify-between p-6 md:p-8">
          <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{p.year}</p>
          <h3 className="font-display text-4xl leading-[0.98] md:text-5xl">{p.title}</h3>
          <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{p.status}</p>
        </div>
        <div className="flex flex-col">
          <p className="font-display text-2xl leading-snug md:text-3xl">{p.summary}</p>
          {p.statusNote && <p className="mt-6 max-w-lg text-sm leading-relaxed text-muted">{p.statusNote}</p>}
          <button
            type="button"
            aria-expanded={open}
            aria-controls={detailsId}
            onClick={() => setOpen(!open)}
            className="calm-plus mt-10 flex w-fit items-center gap-3 font-mono text-xs tracking-[0.2em] uppercase"
          >
            <span aria-hidden="true" className="calm-plus-box">
              <span className="calm-plus-glyph">+</span>
            </span>
            Details
          </button>
          <div id={detailsId} hidden={!open} className="calm-details">
            <p className="mt-8 max-w-xl leading-relaxed">{p.problem}</p>
            <ul className="mt-8 max-w-xl space-y-3 text-sm leading-relaxed text-muted">
              {p.built.map((b) => (
                <li key={b} className="flex gap-3">
                  <span aria-hidden="true">—</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8 font-mono text-xs tracking-[0.1em] text-muted">{p.stack.join(" · ")}</p>
            <Link href={`/work/${p.slug}`} className="mt-8 inline-block underline decoration-current/30 underline-offset-4 hover:decoration-current">
              The full case study
            </Link>
          </div>
        </div>
      </article>

      <p className="mt-10 hidden font-mono text-[0.65rem] tracking-[0.2em] text-muted uppercase md:block">
        ← → or 1–{n} to switch · Esc to close
      </p>
    </div>
  );
}
