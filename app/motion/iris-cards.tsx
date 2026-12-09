"use client";

import Link from "next/link";
import { ViewTransition } from "react";
import { morphName, titleName } from "./iris-data";

/**
 * Iris reveal on hover or focus. Test bench only (/motion).
 *
 * The screenshot sits on top of the card, clipped to a circle of radius 0.
 * Hover or focus grows the circle to cover the card; leaving shrinks it.
 * It opens from where the pointer came in and closes back to that point
 * (R1, kept after round 2). Keyboard focus opens from the centre. Only
 * clip-path animates; nothing carries will-change.
 *
 * Round 7: clicking a card navigates to /motion/[slug] and the card morphs
 * into that page's hero (and the title into its title) through React's
 * <ViewTransition>, one shared name per slug. Unsupported browsers and
 * reduced motion get a plain, instant navigation.
 */
export type IrisItem = {
  slug: string;
  title: string;
  summary: string;
  src: string;
  alt: string;
  width: number;
  height: number;
};

/**
 * Open after the origin is committed, with no transition on the move: else
 * the circle's centre slides in from the old point instead of growing where
 * the pointer entered.
 */
function open(el: HTMLElement, x: string, y: string) {
  const img = el.querySelector<HTMLElement>(".iris-img")!;
  // Moving a closed circle must not itself animate.
  img.style.transition = "none";
  el.style.setProperty("--x", x);
  el.style.setProperty("--y", y);
  void getComputedStyle(img).clipPath;
  img.style.transition = "";
  el.dataset.open = "";
}

function onEnter(e: React.PointerEvent<HTMLAnchorElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  open(
    el,
    `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`,
    `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`,
  );
}

function onLeave(e: React.PointerEvent<HTMLAnchorElement>) {
  if (!e.currentTarget.matches(":focus-visible"))
    delete e.currentTarget.dataset.open;
}

// Keyboard focus has no pointer: open from the middle.
function onFocus(e: React.FocusEvent<HTMLAnchorElement>) {
  const el = e.currentTarget;
  if (el.matches(":focus-visible") && !("open" in el.dataset))
    open(el, "50%", "50%");
}

function onBlur(e: React.FocusEvent<HTMLAnchorElement>) {
  if (!e.currentTarget.matches(":hover")) delete e.currentTarget.dataset.open;
}

export function IrisCards({ items }: { items: IrisItem[] }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {items.map((w) => (
        <ViewTransition
          key={w.slug}
          name={morphName(w.slug)}
          share="morph"
          default="none"
        >
          <Link
            href={`/motion/${w.slug}`}
            className="iris-card relative block aspect-[4/3] overflow-hidden rounded-xl border border-current/15"
            onPointerEnter={onEnter}
            onPointerLeave={onLeave}
            onFocus={onFocus}
            onBlur={onBlur}
          >
            <div className="flex h-full flex-col justify-end p-6">
              <ViewTransition
                name={titleName(w.slug)}
                share="morph"
                default="none"
              >
                <h3 className="font-display w-fit text-3xl tracking-[-0.01em]">
                  {w.title}
                </h3>
              </ViewTransition>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {w.summary}
              </p>
            </div>
            <div className="iris-img absolute inset-0" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */}
              <img
                src={w.src}
                alt=""
                width={w.width}
                height={w.height}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover object-top"
              />
            </div>
          </Link>
        </ViewTransition>
      ))}
    </div>
  );
}
