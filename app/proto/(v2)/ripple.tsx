"use client";

import { useEffect, useId, useRef } from "react";
import { useLayers, useReducedMotion } from "./layers";

/**
 * Layer 3 — image ripple, the fallback route. The project page's one canvas
 * is the sculpture in its box, so a WebGL plane for the screenshot would be
 * a second canvas; instead an SVG displacement filter distorts the image in
 * proportion to pointer speed while the pointer moves over it, and decays
 * to nothing (rough: the distortion is image-wide, not a local ring). The filter is attached only while the
 * ripple is alive and removed at rest, so an idle image costs nothing.
 * Off or reduced motion: no filter at all.
 *
 * Wrap the <img>: <Ripple><img …/></Ripple>.
 */
export function Ripple({ children }: { children: React.ReactNode }) {
  const { ripple } = useLayers();
  const reduced = useReducedMotion();
  const id = `pr-ripple-${useId().replace(/:/g, "")}`;
  const host = useRef<HTMLDivElement>(null);
  const disp = useRef<SVGFEDisplacementMapElement>(null);
  const turb = useRef<SVGFETurbulenceElement>(null);

  useEffect(() => {
    const el = host.current;
    const d = disp.current;
    const tb = turb.current;
    if (!el || !d || !tb || !ripple || reduced) return;
    let strength = 0;
    let raf = 0;
    let lx = 0;
    let ly = 0;
    let t = 0;
    const tick = () => {
      strength *= 0.9;
      t += 0.016;
      d.setAttribute("scale", strength.toFixed(2));
      tb.setAttribute("baseFrequency", `${(0.012 + Math.sin(t * 3) * 0.002).toFixed(4)} ${(0.028 + Math.cos(t * 2) * 0.004).toFixed(4)}`);
      if (strength > 0.3) raf = requestAnimationFrame(tick);
      else {
        raf = 0;
        el.style.filter = "";
      }
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const v = Math.hypot(e.clientX - lx, e.clientY - ly);
      lx = e.clientX;
      ly = e.clientY;
      strength = Math.min(28, strength + v * 0.35);
      if (!raf) {
        el.style.filter = `url(#${id})`;
        raf = requestAnimationFrame(tick);
      }
    };
    el.addEventListener("pointermove", onMove);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointermove", onMove);
      el.style.filter = "";
    };
  }, [ripple, reduced, id]);

  return (
    <div ref={host} className="pr-ripple h-full w-full">
      {children}
      <svg width="0" height="0" className="absolute" aria-hidden="true" focusable="false">
        <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.012 0.028" numOctaves="1" seed="3" result="n" />
          <feDisplacementMap ref={disp} in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </div>
  );
}
