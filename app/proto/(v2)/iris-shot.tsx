"use client";

import type { Shot } from "@/lib/content";
import { Ripple } from "./ripple";

/**
 * The project's real screenshot behind the R1 iris: on hover the circle opens
 * from where the pointer came in and closes back to it; keyboard focus opens
 * from the centre. Reuses the bench's .iris-card / .iris-img rules
 * (motion.css). On touch screens, where there is no hover, the image simply
 * shows (proto.css). clip-path only.
 */
function open(el: HTMLElement, x: string, y: string) {
  const img = el.querySelector<HTMLElement>(".iris-img")!;
  img.style.transition = "none";
  el.style.setProperty("--x", x);
  el.style.setProperty("--y", y);
  void getComputedStyle(img).clipPath;
  img.style.transition = "";
  el.dataset.open = "";
}

export function IrisShot({ shot, title }: { shot: Shot; title: string }) {
  return (
    <figure className="mt-16">
      <div
        tabIndex={0}
        role="img"
        aria-label={shot.alt}
        data-cursor-label={title}
        className="iris-card pr-iris relative aspect-[16/10] overflow-hidden rounded-xl border border-current/15"
        onPointerEnter={(e) => {
          if (e.pointerType !== "mouse") return;
          const r = e.currentTarget.getBoundingClientRect();
          open(
            e.currentTarget,
            `${(((e.clientX - r.left) / r.width) * 100).toFixed(1)}%`,
            `${(((e.clientY - r.top) / r.height) * 100).toFixed(1)}%`,
          );
        }}
        onPointerLeave={(e) => {
          if (!e.currentTarget.matches(":focus-visible")) delete e.currentTarget.dataset.open;
        }}
        onFocus={(e) => {
          if (e.currentTarget.matches(":focus-visible")) open(e.currentTarget, "50%", "50%");
        }}
        onBlur={(e) => {
          if (!e.currentTarget.matches(":hover")) delete e.currentTarget.dataset.open;
        }}
      >
        <div className="grid h-full place-items-center p-6 text-center">
          <p className="font-display text-3xl tracking-[-0.01em] md:text-5xl">{title}</p>
        </div>
        <div className="iris-img absolute inset-0">
          <Ripple>
            {/* eslint-disable-next-line @next/next/no-img-element -- prototype, fixed-size real screenshot */}
            <img
            src={shot.src}
            alt=""
            width={shot.width}
            height={shot.height}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
          </Ripple>
        </div>
      </div>
      {shot.caption && <figcaption className="mt-3 text-sm text-muted">{shot.caption}</figcaption>}
    </figure>
  );
}
