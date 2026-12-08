"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { SmoothScroll } from "./SmoothScroll";

/**
 * The film layer: fixed behind the whole page, loaded after the page is
 * usable (§4.2). Text never waits for it; without WebGL the page is simply the
 * page, with the CSS atmosphere behind it.
 */
const FilmCanvas = dynamic(() => import("./FilmCanvas").then((m) => m.FilmCanvas), { ssr: false });

/**
 * Whether the browser has WebGL at all — checked WITHOUT creating a context.
 * Creating a throwaway context here used to cost a synchronous GPU round trip
 * (over a second on a cold GPU process) in the middle of hydration, delaying
 * the first paint. If the real context then fails, FilmCanvas's error
 * boundary drops the film and the page stays as it is.
 */
function webglSupported(): boolean {
  return typeof window !== "undefined" && ("WebGL2RenderingContext" in window || "WebGLRenderingContext" in window);
}

export function FilmBackdrop() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!webglSupported()) return;
    // Mount once the page has painted and the main thread is idle, so the
    // film's setup never competes with the text arriving (§4.2).
    const w = window as Window & {
      requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (w.requestIdleCallback) {
      const id = w.requestIdleCallback(() => setReady(true), { timeout: 600 });
      return () => w.cancelIdleCallback?.(id);
    }
    const id = window.setTimeout(() => setReady(true), 250);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <>
      <SmoothScroll />
      {/* -z-10 inside a positioned, background-less wrapper: behind the text,
          above the page background. The wrapper must stay transparent. */}
      <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
        {ready && <FilmCanvas />}
      </div>
    </>
  );
}
