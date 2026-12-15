/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Long-task probe for /room (docs/perf.md method, for clicks instead of
 * scroll). Per run: load the page and record its JS; press "Enter the
 * studio" and record long tasks (>50 ms) until the room is revealed; then
 * press "Look at the screen" and record long tasks and every frame through
 * the camera flight; then Esc and the same for the flight back; then the
 * scroll tour, driven by 30 wheel steps.
 *
 * Usage: PLAYWRIGHT_CORE=…/playwright-core node scripts/room-probe.cjs <base-url> <out.json> [runs]
 * PROBE_FEATURES (JSON) sets Dev-panel switches first, for an A/B.
 * Run against a production build (next start), never next dev.
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");

const BASE = process.argv[2] || "http://127.0.0.1:3002";
const OUT = process.argv[3] || "room-perf.json";
const RUNS = Number(process.argv[4] || 3);

const PROFILES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, cpu: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, cpu: 4 },
};

const INIT = () => {
  window.__perf = { longtasks: [], frames: [], recording: false, draws: 0 };
  // Count WebGL draw calls: at rest, any count means the scene keeps redrawing.
  for (const C of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!C) continue;
    for (const k of ["drawArrays", "drawElements", "drawArraysInstanced", "drawElementsInstanced"]) {
      const f = C.prototype[k];
      if (!f) continue;
      C.prototype[k] = function (...a) {
        window.__perf.draws++;
        return f.apply(this, a);
      };
    }
  }
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__perf.longtasks.push([e.startTime, e.duration]);
  }).observe({ type: "longtask", buffered: true });
  const tick = (t) => {
    if (window.__perf.recording) window.__perf.frames.push(t);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

const round = (n) => Math.round(n * 10) / 10;
const jsKB = (page) =>
  page.evaluate(() =>
    Math.round(
      performance
        .getEntriesByType("resource")
        .filter((r) => r.initiatorType === "script" || r.name.endsWith(".js"))
        .reduce((s, r) => s + (r.encodedBodySize || 0), 0) / 1024,
    ),
  );
const since = (page, t0) =>
  page.evaluate((t) => window.__perf.longtasks.filter(([s]) => s >= t).map(([, d]) => d), t0);

async function flight(page, act) {
  const t0 = await page.evaluate(() => {
    window.__perf.frames = [];
    window.__perf.recording = true;
    return performance.now();
  });
  await act();
  await page.waitForTimeout(1600);
  const frames = await page.evaluate(() => {
    window.__perf.recording = false;
    return window.__perf.frames;
  });
  const gaps = frames.slice(1).map((t, i) => t - frames[i]);
  const tasks = await since(page, t0);
  const sorted = [...gaps].sort((a, b) => a - b);
  return {
    longTasks: tasks.length,
    maxTask: round(Math.max(0, ...tasks)),
    avgFrame: round(gaps.reduce((a, b) => a + b, 0) / Math.max(1, gaps.length)),
    p95Frame: round(sorted[Math.floor(sorted.length * 0.95)] ?? 0),
    maxFrameGap: round(Math.max(0, ...gaps)),
    framesOver33: gaps.filter((g) => g > 33.4).length,
    frames: frames.length,
  };
}

async function measure(browser, name) {
  const prof = PROFILES[name];
  const ctx = await browser.newContext({ ...prof, colorScheme: "dark" });
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  // Optional: Dev-panel switches for an A/B, e.g. PROBE_FEATURES='{"plants":false}'.
  if (process.env.PROBE_FEATURES)
    await page.addInitScript((f) => localStorage.setItem("room-v2-features", f), process.env.PROBE_FEATURES);
  const cdp = await ctx.newCDPSession(page);
  if (prof.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: prof.cpu });
  await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  const pageJS = await jsKB(page);
  const loadTasks = await since(page, 0);

  const t0 = await page.evaluate(() => performance.now());
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 60000 });
  const enterMs = (await page.evaluate(() => performance.now())) - t0;
  await page.waitForTimeout(300);
  const enterTasks = await since(page, t0);
  const roomJS = (await jsKB(page)) - pageJS;

  const zoomIn = await flight(page, () => page.getByRole("button", { name: "Look at the screen" }).click());
  // On the screen: settled, then three project switches (arrows), ~3 s.
  await page.waitForSelector('.room-stage[data-arrived="screen"]', { timeout: 20000 });
  await page.waitForTimeout(1500);
  const screen = await flight(page, async () => {
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("ArrowRight");
      await page.waitForTimeout(500);
    }
  });
  const zoomOut = await flight(page, () => page.keyboard.press("Escape"));
  await page.waitForSelector('.room-stage[data-arrived="wide"]', { timeout: 20000 });

  // At rest in the wide view (after the hints settle): draw calls in 3 s.
  await page.mouse.move(5, prof.viewport.height - 5);
  await page.waitForTimeout(4500);
  const d0 = await page.evaluate(() => window.__perf.draws);
  await page.waitForTimeout(3000);
  const idleDraws = (await page.evaluate(() => window.__perf.draws)) - d0;
  // Hovering: the pointer sweeps the room for ~3 s (raycasts, hover redraws).
  const hover = await flight(page, async () => {
    const { width: w, height: h } = prof.viewport;
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      await page.mouse.move(w * (0.1 + 0.8 * t), h * (0.35 + 0.25 * Math.sin(t * Math.PI * 3)));
      await page.waitForTimeout(40);
    }
  });

  // Scroll tour: enter, then scroll through it with real wheel input.
  await page.getByRole("button", { name: "Scroll tour" }).click();
  await page.waitForSelector('.room-stage[data-arrived="tour"]', { timeout: 20000 });
  await page.mouse.move(prof.viewport.width / 2, prof.viewport.height / 2);
  const tour = await flight(page, async () => {
    for (let i = 0; i < 30; i++) {
      await page.mouse.wheel(0, 100 * prof.deviceScaleFactor); // Chrome divides wheel deltas by DPR
      await page.waitForTimeout(50);
    }
  });
  tour.reachedEnd = await page.evaluate(() => /End of the tour/.test(document.querySelector(".room-tour-hint")?.textContent ?? ""));
  await ctx.close();
  return {
    pageJS_KB: pageJS,
    pageLongTasks: loadTasks.length,
    roomJS_KB: roomJS,
    enter: { toRevealMs: Math.round(enterMs), longTasks: enterTasks.length, maxTask: round(Math.max(0, ...enterTasks)), tasks: enterTasks.map(round) },
    zoomIn,
    screen,
    zoomOut,
    idleDraws3s: idleDraws,
    hover,
    tour,
  };
}

(async () => {
  const browser = await chromium.launch({
    args: (process.env.CHROME_ARGS || "--use-angle=gl --enable-gpu --ignore-gpu-blocklist").split(" "),
  });
  const p = await browser.newPage();
  const gpu = await p.evaluate(() => {
    const g = document.createElement("canvas").getContext("webgl2");
    const e = g && g.getExtension("WEBGL_debug_renderer_info");
    return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : "none";
  });
  await p.close();
  const results = { base: BASE, gpu, when: new Date().toISOString(), runs: [] };
  for (const name of Object.keys(PROFILES)) {
    for (let i = 0; i < RUNS; i++) {
      const r = await measure(browser, name);
      results.runs.push({ profile: name, run: i + 1, ...r });
      console.log(name, i + 1, JSON.stringify(r));
    }
  }
  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify(results, null, 2));
  console.log("gpu:", gpu);
})();
