"use client";

import Link from "next/link";

/**
 * Iris reveal on hover or focus. Test bench only (/motion).
 *
 * The screenshot sits on top of the card, clipped to a circle of radius 0.
 * Hover or focus grows the circle to cover the card; leaving shrinks it.
 * R1 opens from where the pointer came in and closes back to that point;
 * R2 opens from the centre while the image settles from 1.1× to 1×.
 * Keyboard focus opens from the centre in both. Only clip-path and transform
 * animate; nothing carries will-change.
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
  if (el.dataset.iris !== "cursor") return open(el, "50%", "50%");
  const r = el.getBoundingClientRect();
  open(
    el,
    `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`,
    `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`,
  );
}

function onLeave(e: React.PointerEvent<HTMLAnchorElement>) {
  if (!e.currentTarget.matches(":focus-visible")) delete e.currentTarget.dataset.open;
}

// Keyboard focus has no pointer: open from the middle.
function onFocus(e: React.FocusEvent<HTMLAnchorElement>) {
  const el = e.currentTarget;
  if (el.matches(":focus-visible") && !("open" in el.dataset)) open(el, "50%", "50%");
}

function onBlur(e: React.FocusEvent<HTMLAnchorElement>) {
  if (!e.currentTarget.matches(":hover")) delete e.currentTarget.dataset.open;
}

export function IrisCards({ items, variant }: { items: IrisItem[]; variant: "cursor" | "centre" }) {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      {items.map((w) => (
        <Link
          key={w.slug}
          href={`/work/${w.slug}`}
          data-iris={variant}
          className="iris-card relative block aspect-[4/3] overflow-hidden rounded-xl border border-current/15"
          onPointerEnter={onEnter}
          onPointerLeave={onLeave}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          <div className="flex h-full flex-col justify-end p-6">
            <h3 className="font-display text-3xl tracking-[-0.01em]">{w.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{w.summary}</p>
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
      ))}
    </div>
  );
}
