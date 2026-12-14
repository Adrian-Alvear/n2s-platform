"use client";

import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import * as THREE from "three";
import { PROJECTS } from "../../projects";
import { SignatureStage } from "../../kinetic/signature";
import { atRest, clamp01, type Rig } from "../_kit/rig";
import { StopCopy } from "../_kit/shell";
import { pad, type Stop, STOPS } from "../_kit/stops";
import { projectAt } from "../_kit/three";
import { PX, SCREEN, SCREEN_AT } from "./place";

const centre = new THREE.Vector3(SCREEN.x, SCREEN.y, SCREEN.z);
const v = new THREE.Vector3();

/**
 * How the display reads from where the camera is. Head-on and close it is
 * just the page, crisp. Seen at an angle the glass shows (a soft sheen that
 * slides with the angle); from the room, a faint pixel grid shows too.
 */
function glassFor(el: HTMLElement, camera: THREE.Camera, fit: number) {
  v.copy(camera.position).sub(centre);
  const dist = v.length();
  v.normalize();
  const angle = 1 - Math.abs(v.z);
  const glare = clamp01((angle - 0.015) * 5);
  const grid = clamp01((dist / fit - 1.6) * 0.8);
  el.style.setProperty("--glare", glare.toFixed(3));
  el.style.setProperty("--glare-x", `${(50 + v.x * 120).toFixed(1)}%`);
  el.style.setProperty("--grid", grid.toFixed(3));
}

function flag(el: HTMLElement, name: string, on: boolean) {
  if (el.hasAttribute(name) !== on) el.toggleAttribute(name, on);
}

/**
 * The site, on the screen, as real DOM (CSS 3D, so text stays as sharp as
 * the browser can set it): a nav of every place and the current one beside
 * it. A project shows its copy and its live K15 miniature.
 */
export function Site({ rig, index, go, fit }: { rig: Rig; index: number; go: (i: number) => void; fit: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const nav = useRef<HTMLElement>(null);
  const bar = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<Stop>(STOPS[index]!);
  const stop = STOPS[index]!;
  const leaving = stop.key !== shown.key;
  useEffect(() => {
    if (!leaving) return;
    const t = setTimeout(() => setShown(stop), 180);
    return () => clearTimeout(t);
  }, [stop, leaving]);
  const k = projectAt(index);
  // The miniature switches once the camera has arrived, never mid-flight:
  // a new miniature's first paint is heavy, and a still camera hides it.
  const [mini, setMini] = useState(k >= 0 ? k : 0);
  const wanted = useRef(mini);
  // The marker beside the nav glides to the current place. (Html renders
  // into its own root, a beat later, so find the button by its place.)
  useLayoutEffect(() => {
    const cur = nav.current?.querySelector<HTMLElement>(`[data-i="${index}"]`);
    const b = bar.current;
    if (!b) return;
    if (!cur) {
      b.style.opacity = "0";
      return;
    }
    b.style.opacity = "1";
    b.style.transform = `translateY(${cur.offsetTop + cur.offsetHeight / 2 - 9}px)`;
  }, [index]);
  useFrame(({ camera }) => {
    const el = wrap.current;
    if (!el) return;
    if (k >= 0 && k !== wanted.current && (atRest(rig) || rig.reduced)) {
      wanted.current = k;
      setMini(k);
    }
    flag(el, "data-on", rig.intro > SCREEN_AT);
    flag(el, "data-still", atRest(rig) || rig.o > 0);
    glassFor(el, camera, fit);
  });
  return (
    <Html transform position={[SCREEN.x, SCREEN.y, SCREEN.z + 0.0015]} distanceFactor={(SCREEN.w / PX.w) * 400} zIndexRange={[5, 0]}>
      <div ref={wrap} className="ds-screen">
        <aside ref={nav} className="ds-nav">
          <span ref={bar} className="ds-bar" aria-hidden="true" />
          <button type="button" className="ds-brand" onClick={() => go(0)}>
            N2S
          </button>
          <p className="wd-mono ds-label">Work</p>
          <ol>
            {STOPS.map((s, i) =>
              s.kind === "project" ? (
                <li key={s.key}>
                  <button type="button" data-i={i} aria-current={i === index ? "page" : undefined} onClick={() => go(i)}>
                    <span className="wd-mono">{pad(s.n)}</span> {s.label}
                  </button>
                </li>
              ) : null,
            )}
          </ol>
          <ol className="ds-nav-end">
            {STOPS.map((s, i) =>
              s.kind === "about" || s.kind === "contact" ? (
                <li key={s.key}>
                  <button type="button" data-i={i} aria-current={i === index ? "page" : undefined} onClick={() => go(i)}>
                    {s.label}
                  </button>
                </li>
              ) : null,
            )}
          </ol>
        </aside>
        <main className="ds-main" data-kind={shown.kind}>
          <div className="ds-copy">
            <StopCopy key={shown.key} stop={shown} leaving={leaving} />
          </div>
          <div className="ds-mini" data-off={shown.kind === "project" && !leaving && mini === k ? undefined : ""}>
            <div className="wd-mini">
              <SignatureStage projects={PROJECTS} index={mini} />
            </div>
          </div>
        </main>
        {/* The panel itself: pixel grid from afar, glass at an angle. */}
        <div className="ds-grid" aria-hidden="true" />
        <div className="ds-glare" aria-hidden="true" />
      </div>
    </Html>
  );
}
