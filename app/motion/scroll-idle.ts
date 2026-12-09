/**
 * Run `cb` once the page has not scrolled for `quiet` ms. The 3D section's
 * unavoidable main-thread work (parsing three.js, creating the WebGL
 * context, compiling shaders) is gated on this, so any stall lands while
 * nothing on screen is moving, where a dropped frame cannot be seen.
 * Returns a cancel function.
 */
export function whenScrollIdle(cb: () => void, quiet = 150): () => void {
  let last = performance.now();
  let timer = 0;
  const onScroll = () => {
    last = performance.now();
  };
  const check = () => {
    const wait = quiet - (performance.now() - last);
    if (wait > 0) {
      timer = window.setTimeout(check, wait);
      return;
    }
    removeEventListener("scroll", onScroll);
    cb();
  };
  addEventListener("scroll", onScroll, { passive: true });
  timer = window.setTimeout(check, quiet);
  return () => {
    clearTimeout(timer);
    removeEventListener("scroll", onScroll);
  };
}
