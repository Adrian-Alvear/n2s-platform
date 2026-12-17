"use client";

import { useEffect } from "react";
import { useLayers, useReducedMotion } from "./layers";

const TARGETS = ".pr-shell [data-magnetic], .pr-shell .mo-switch-btn";
const REACH = 28; // px beyond the element's box where the pull starts
const PULL = 0.28; // fraction of the pointer's offset from the centre
const MAX = 10; // px

/**
 * Layer 4 — magnetic controls. One delegated pointermove: the control under
 * (or near) a mouse pointer drifts toward it, by the CSS `translate`
 * property only; on leaving it springs back. One rAF loop for all of them,
 * stopped when everything has settled. Press, underline and focus states
 * are CSS (proto.css, scoped to data-l-magnetic="on"). Mouse only; off or
 * reduced motion: nothing moves.
 */
export function Magnetic() {
  const { magnetic } = useLayers();
  const reduced = useReducedMotion();

  useEffect(() => {
    if (!magnetic || reduced || !matchMedia("(pointer: fine)").matches) return;
    type S = { x: number; y: number; tx: number; ty: number };
    const live = new Map<HTMLElement, S>();
    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min(now - last, 50) : 16;
      last = now;
      const k = 1 - Math.exp(-dt / 70);
      let busy = false;
      live.forEach((s, el) => {
        s.x += (s.tx - s.x) * k;
        s.y += (s.ty - s.y) * k;
        const done = Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) < 0.05;
        if (done && s.tx === 0 && s.ty === 0) {
          el.style.translate = "";
          live.delete(el);
          return;
        }
        el.style.translate = `${s.x.toFixed(2)}px ${s.y.toFixed(2)}px`;
        if (!done) busy = true;
      });
      if (busy) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        last = 0;
      }
    };
    const kick = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const near = new Set<HTMLElement>();
      // Only controls in view are checked; the list is short.
      document.querySelectorAll<HTMLElement>(TARGETS).forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.bottom < 0 || r.top > innerHeight) return;
        // The element's resting box: subtract the current pull.
        const s = live.get(el);
        const cx = r.left + r.width / 2 - (s?.x ?? 0);
        const cy = r.top + r.height / 2 - (s?.y ?? 0);
        const dx = e.clientX - cx;
        const dy = e.clientY - cy;
        if (Math.abs(dx) > r.width / 2 + REACH || Math.abs(dy) > r.height / 2 + REACH) return;
        near.add(el);
        const st = s ?? { x: 0, y: 0, tx: 0, ty: 0 };
        st.tx = Math.max(-MAX, Math.min(MAX, dx * PULL));
        st.ty = Math.max(-MAX, Math.min(MAX, dy * PULL));
        live.set(el, st);
      });
      live.forEach((s, el) => {
        if (!near.has(el)) {
          s.tx = 0;
          s.ty = 0;
        }
      });
      if (live.size) kick();
    };

    addEventListener("pointermove", onMove, { passive: true });
    return () => {
      removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
      live.forEach((_, el) => (el.style.translate = ""));
    };
  }, [magnetic, reduced]);

  return null;
}
