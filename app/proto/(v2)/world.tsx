"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, useSyncExternalStore } from "react";
import { whenScrollIdle } from "../../motion/scroll-idle";
import { SculptureStage, type Theme } from "../../motion/sculpture-section";
import { useLayers, useReducedMotion } from "./layers";

const WorldCanvas = dynamic(() => import("./world-canvas"), { ssr: false });

function subscribeLook(cb: () => void) {
  const main = document.querySelector(".mo-bench");
  if (!main) return () => {};
  const mo = new MutationObserver(cb);
  mo.observe(main, { attributes: true, attributeFilter: ["data-look"] });
  return () => mo.disconnect();
}
const look = (): Theme =>
  document.querySelector<HTMLElement>(".mo-bench")?.dataset.look === "l2" ? "light" : "dark";

/** The fixed, page-wide canvas (layer 1). three.js loads at a scroll pause. */
function TravellingWorld() {
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);
  const theme = useSyncExternalStore(subscribeLook, look, () => "dark" as Theme);
  useEffect(() => whenScrollIdle(() => setLoad(true)), []);
  return (
    <div
      className="mo-sculpture pr-world pointer-events-none fixed inset-0 -z-10"
      data-ready={ready ? "" : undefined}
      aria-hidden="true"
    >
      {load && <WorldCanvas theme={theme} onReady={() => setReady(true)} />}
    </div>
  );
}

/**
 * The hero's sculpture slot. Layer 1 on (and motion allowed): the slot stays
 * empty, keeping the column, and the fixed world sculpture sits over it at
 * its first stop. Off, or reduced motion: v1's in-flow sculpture, static
 * under reduced motion.
 */
export function HeroSculpture() {
  const { travel } = useLayers();
  const reduced = useReducedMotion();
  const on = travel && !reduced;
  return (
    <>
      {on ? (
        <div className="h-[22vh] md:h-[72vh]" aria-hidden="true" />
      ) : (
        <SculptureStage shape="ribbon" finish="clay" className="h-[46vh] min-h-[300px] md:h-[72vh]" />
      )}
      {on && <TravellingWorld />}
    </>
  );
}
