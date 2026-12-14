/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of the Night Studio Desk (/motion/worlds/desk) into
 * shots/worlds/desk-v2/: four intro frames, the room idle, the push back in
 * half-way, the screen on Still, AXA and Launches, About, Contact, phone.
 * Also measures first load (bytes by type) and long tasks into perf.json.
 *
 * Usage: node scripts/desk-shots.cjs [base-url]
 * Needs playwright-core and a Chromium (PLAYWRIGHT_CORE can point at one).
 * Software WebGL: good for looking; frame timing is not representative.
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3310";
const OUT = path.join("shots", "worlds", "desk-v2");
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
fs.mkdirSync(OUT, { recursive: true });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${name}.png`) });

const INIT = () => {
  window.__lt = [];
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__lt.push([Math.round(e.startTime), Math.round(e.duration)]);
  }).observe({ type: "longtask", buffered: true });
};

async function open(browser, opts, tier, query = "") {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.addInitScript(INIT);
  const bytes = {};
  // Bytes over the wire (encoded, as transferred), by kind.
  page.on("requestfinished", async (req) => {
    try {
      const len = (await req.sizes()).responseBodySize;
      const type = req.resourceType();
      const url = req.url();
      const key = url.includes("/models/worlds/") ? "assets(3D)" : type;
      bytes[key] = (bytes[key] || 0) + len;
    } catch {}
  });
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 300)));
  const t0 = Date.now();
  await page.goto(`${BASE}/motion/worlds/desk?tier=${tier}${query}`, { waitUntil: "load" });
  await page.waitForSelector(".wd-shell[data-ready]", { timeout: 120000 });
  return { ctx, page, bytes, readyMs: Date.now() - t0 };
}

const go = (page, n) =>
  page.evaluate((n) => document.querySelectorAll(".wd-rail ol button")[n]?.click(), n);

(async () => {
  const browser = await chromium.launch({
    // CHROME_ARGS="--use-angle=gl --enable-gpu --ignore-gpu-blocklist" for the real GPU (as perf-probe.cjs).
    args: (process.env.CHROME_ARGS || "--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist").split(" "),
  });
  const want = (k) => !ONLY || ONLY.includes(k);
  const perf = {};
  if (want("desktop")) {
    const { ctx, page, bytes, readyMs } = await open(browser, { viewport: { width: 1440, height: 900 } }, process.env.TIER || "high");
    await wait(9000);
    perf.desktop = { readyMs, bytes, longtasks: await page.evaluate(() => window.__lt) };
    for (const [n, name] of [[1, "screen-still"], [2, "screen-axa"], [3, "screen-launches"], [8, "about"], [9, "contact"]]) {
      await go(page, n);
      await wait(Number(process.env.SETTLE || 6000));
      await shot(page, name);
    }
    await page.mouse.move(1100, 300);
    await page.click(".wd-room");
    await wait(5000);
    await page.mouse.move(300, 600, { steps: 8 });
    await wait(1500);
    await shot(page, "room-idle");
    await page.click(".wd-room");
    await wait(900);
    await shot(page, "push-in-mid");
    await ctx.close();
  }
  if (want("perf")) {
    // First load, long tasks, and frame times at the screen and in the room.
    const frames = (page, ms) =>
      page.evaluate(
        (ms) =>
          new Promise((done) => {
            const t = [];
            const tick = (now) => {
              t.push(now);
              if (now - t[0] < ms) requestAnimationFrame(tick);
              else {
                const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b);
                done({ frames: d.length, avg: +(d.reduce((a, b) => a + b, 0) / d.length).toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), worst: +d[d.length - 1].toFixed(1) });
              }
            };
            requestAnimationFrame(tick);
          }),
        ms,
      );
    for (const tier of (process.env.TIERS || "high,mid").split(",")) {
      const { ctx, page, bytes, readyMs } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 }, tier);
      await wait(8500);
      const intro = await page.evaluate(() => window.__lt);
      const screen = await frames(page, 4000);
      await go(page, 2);
      const fly = await frames(page, 2500);
      await page.click(".wd-room");
      await wait(1600);
      const room = await frames(page, 4000);
      perf[tier] = { readyMs, kb: Object.fromEntries(Object.entries(bytes).map(([k, v]) => [k, Math.round(v / 1024)])), longtasks: intro, screen, fly, room };
      await ctx.close();
    }
  }
  if (want("intro")) {
    // The 7 s intro, held at four points: dark room, lamp on, screen on, the push.
    for (const [i, at] of [[1, 0.06], [2, 0.2], [3, 0.46], [4, 0.78]]) {
      const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 } }, process.env.TIER || "high", `&introAt=${at}`);
      await wait(3500);
      await shot(page, `intro-${i}`);
      await ctx.close();
    }
  }
  if (want("phone")) {
    const { ctx, page, bytes, readyMs } = await open(
      browser,
      { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      "low",
    );
    await wait(8000);
    perf.phone = { readyMs, bytes, longtasks: await page.evaluate(() => window.__lt) };
    await go(page, 2);
    await wait(5000);
    await shot(page, "phone");
    await ctx.close();
  }
  if (Object.keys(perf).length) fs.writeFileSync(path.join(OUT, process.env.PERF_OUT || "perf.json"), JSON.stringify(perf, null, 2));
  await browser.close();
})();
