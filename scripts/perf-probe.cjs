/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Frame-time probe for the public site (docs/perf.md).
 *
 * Loads a page in headless Chromium, waits for the intro, then scrolls it top
 * to bottom with real wheel input (so Lenis handles it exactly as for a
 * person) while a requestAnimationFrame probe records every frame. Also
 * records LCP, long tasks (>50 ms) during load and during the scroll, total
 * blocking time, and the JavaScript the page downloaded.
 *
 * Usage: node scripts/perf-probe.cjs <base-url> <out.json> [runs]
 * Needs playwright-core and a Chromium (PLAYWRIGHT_CORE can point at one).
 * Run against a production build, never next dev.
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");

const BASE = process.argv[2] || "http://127.0.0.1:3300";
const OUT = process.argv[3] || "perf.json";
const RUNS = Number(process.argv[4] || 3);
const ROUTES = (process.env.ROUTES || "/,/work,/work/launches").split(",");

const PROFILES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, cpu: 1, step: 50 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, cpu: 4, step: 50 },
};

// Installed before any page script: observers that buffer from navigation.
const INIT = () => {
  window.__perf = { lcp: 0, longtasks: [], frames: [], recording: false };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__perf.lcp = e.renderTime || e.loadTime || e.startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__perf.longtasks.push([e.startTime, e.duration]);
  }).observe({ type: "longtask", buffered: true });
  // GPU diagnostic (GPU_FINISH=1 only, since it perturbs the pipeline):
  // grab the page's WebGL2 context; after each frame's callbacks, block on
  // gl.finish() and record frame start -> GPU done. Timer queries would be
  // nicer but return zeros on some drivers (WSL's D3D12 among them).
  window.__perf.gpu = [];
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (type, attrs) {
    const c = getContext.call(this, type, attrs);
    if (c && type === "webgl2" && !window.__perf.gl) window.__perf.gl = c;
    return c;
  };
  const gpuTick = (start) => {
    const P = window.__perf;
    if (!P.finish || !P.recording || !P.gl) return;
    setTimeout(() => {
      P.gl.finish();
      P.gpu.push(performance.now() - start);
    }, 0);
  };
  const tick = (t) => {
    if (window.__perf.recording) window.__perf.frames.push(t);
    gpuTick(performance.now());
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const pct = (arr, p) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
};
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

async function measure(browser, profileName, route) {
  const prof = PROFILES[profileName];
  const ctx = await browser.newContext({
    viewport: prof.viewport,
    deviceScaleFactor: prof.deviceScaleFactor,
    isMobile: !!prof.isMobile,
    hasTouch: !!prof.hasTouch,
    colorScheme: "dark",
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  if (prof.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: prof.cpu });
  await page.addInitScript(INIT);
  if (process.env.GPU_FINISH) await page.addInitScript(() => (window.__perf.finish = true));

  await page.goto(BASE + route, { waitUntil: "load" });
  await page.waitForTimeout(4000); // intro flight + film mount (250 ms delay)

  const load = await page.evaluate(() => {
    const js = performance
      .getEntriesByType("resource")
      .filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"));
    const nav = performance.getEntriesByType("navigation")[0];
    return {
      lcp: window.__perf.lcp,
      longtasks: window.__perf.longtasks.slice(),
      jsTransfer: js.reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0) + 0,
      jsDecoded: js.reduce((a, r) => a + (r.decodedBodySize || 0), 0),
      jsCount: js.length,
      domContentLoaded: nav ? nav.domContentLoadedEventEnd : 0,
      canvas: !!document.querySelector("canvas"),
    };
  });

  // Scroll top to bottom with wheel input while the rAF probe records.
  await page.mouse.move(prof.viewport.width / 2, prof.viewport.height / 2);
  const t0 = await page.evaluate(() => {
    window.__perf.frames = [];
    window.__perf.gpu = [];
    window.__perf.recording = true;
    return performance.now();
  });
  for (let i = 0; i < 400; i++) {
    await page.mouse.wheel(0, 100);
    await page.waitForTimeout(prof.step);
    const done = await page.evaluate(
      () => window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2,
    );
    if (done) break;
  }
  await page.waitForTimeout(1200); // let the smooth scroll and the film settle
  const scroll = await page.evaluate((start) => {
    window.__perf.recording = false;
    return {
      frames: window.__perf.frames.slice(),
      gpu: window.__perf.gpu.slice(),
      longtasks: window.__perf.longtasks.filter(([s]) => s >= start),
      y: window.scrollY,
    };
  }, t0);
  await ctx.close();

  const dts = [];
  for (let i = 1; i < scroll.frames.length; i++) dts.push(scroll.frames[i] - scroll.frames[i - 1]);
  const span = scroll.frames.length > 1 ? scroll.frames.at(-1) - scroll.frames[0] : 1;
  const tbt = (tasks) => tasks.reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
  const loadTasks = load.longtasks.filter(([s]) => s < t0);

  return {
    fps: round(((scroll.frames.length - 1) / span) * 1000),
    p95: round(pct(dts, 95)),
    p99: round(pct(dts, 99)),
    worstFrame: round(Math.max(0, ...dts)),
    // Frame start -> GPU finished (GPU_FINISH=1 runs only).
    gpuAvg: round(scroll.gpu.reduce((a, b) => a + b, 0) / (scroll.gpu.length || 1), 2),
    gpuP95: round(pct(scroll.gpu, 95), 2),
    jank: dts.filter((d) => d > 33.4).length,
    frames: dts.length,
    scrollLongTasks: scroll.longtasks.length,
    scrollLongest: round(Math.max(0, ...scroll.longtasks.map(([, d]) => d))),
    scrollTBT: round(tbt(scroll.longtasks)),
    loadLongTasks: loadTasks.length,
    loadTBT: round(tbt(loadTasks)),
    lcp: round(load.lcp),
    jsKB: round(load.jsTransfer / 1024),
    jsDecodedKB: round(load.jsDecoded / 1024),
    jsFiles: load.jsCount,
    canvas: load.canvas,
    scrolledTo: scroll.y,
  };
}

const median = (rows, key) => pct(rows.map((r) => r[key]), 50);

(async () => {
  const browser = await chromium.launch({
    args: (process.env.CHROME_ARGS || "--use-angle=gl --enable-gpu --ignore-gpu-blocklist").split(" "),
  });
  const gpu = await (async () => {
    const p = await browser.newPage();
    const r = await p.evaluate(() => {
      const g = document.createElement("canvas").getContext("webgl2");
      const e = g && g.getExtension("WEBGL_debug_renderer_info");
      return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "none";
    });
    await p.close();
    return r;
  })();
  const results = { base: BASE, gpu, when: new Date().toISOString(), runs: RUNS, rows: [] };
  for (const profile of Object.keys(PROFILES)) {
    for (const route of ROUTES) {
      const runs = [];
      for (let i = 0; i < RUNS; i++) runs.push(await measure(browser, profile, route));
      const keys = Object.keys(runs[0]).filter((k) => typeof runs[0][k] === "number");
      const row = { profile, route, ...Object.fromEntries(keys.map((k) => [k, median(runs, k)])), canvas: runs[0].canvas };
      results.rows.push(row);
      console.log(JSON.stringify(row));
    }
  }
  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify(results, null, 1));
  console.log("GPU:", gpu);
})();
