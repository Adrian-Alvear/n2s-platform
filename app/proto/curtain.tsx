"use client";

import { ViewTransition } from "react";
import { useLayers } from "./layers";

/**
 * Layer 2 — page transitions. Every /proto navigation updates this
 * boundary, so React runs it inside a View Transition with the class
 * "pr-curtain": the new page wipes up over the old one (proto.css). The
 * project morph's named pairs still fly on top. Off: no class, the plain
 * swap (and the morph) as before. Reduced motion: motion.css zeroes every
 * view-transition animation.
 */
export function Curtain({ children }: { children: React.ReactNode }) {
  const { curtain } = useLayers();
  return (
    <ViewTransition update={curtain ? "pr-curtain" : "none"} default="none">
      {children}
    </ViewTransition>
  );
}
