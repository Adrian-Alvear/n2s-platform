/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of a World demo (/motion/worlds/<demo>) into shots/worlds/<demo>/:
 * three intro frames, three projects, about and contact, a phone frame, and
 * (where the demo has one) the view stepped back to the room.
 *
 * Usage: node scripts/world-shots.cjs <demo> [base-url]
 * Needs playwright-core and a Chromium (PLAYWRIGHT_CORE can point at one).
 * Run against a production build. Software WebGL, so frame timing is not
 * representative; it is for looking, not measuring.
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const DEMO = process.argv[2];
const BASE = process.argv[3] || "http://127.0.0.1:3310";
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null;
const OUT = path.join("shots", "worlds", DEMO);
fs.mkdirSync(OUT, { recursive: true });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(browser, opts, tier) {
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror:", e.message));
  page.on("console", (m) => m.type() === "error" && console.log("console:", m.text().slice(0, 300)));
  await page.goto(`${BASE}/motion/worlds/${DEMO}?tier=${tier}`, { waitUntil: "load" });
  await page.waitForSelector(".wd-shell[data-ready]", { timeout: 90000 });
  return { ctx, page };
}

async function go(page, n) {
  await page.evaluate((n) => {
    const b = document.querySelectorAll(".wd-rail ol button")[n];
    if (b) b.click();
  }, n);
}

(async () => {
  const browser = await chromium.launch({
    args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"],
  });
  const want = (k) => !ONLY || ONLY.includes(k);
  if (want("desktop")) {
    const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 } }, process.env.TIER || "high");
    // Intro: three frames across the 3.6 s intro (software GL is slow, so
    // the clock is read from the page rather than assumed).
    for (const [i, ms] of [[1, 250], [2, 1500], [3, 3600]]) {
      await wait(ms - (i === 1 ? 0 : i === 2 ? 250 : 1500));
      await page.screenshot({ path: path.join(OUT, `intro-${i}.png`) });
    }
    for (const [n, name] of [[1, "project-1"], [3, "project-3"], [6, "project-6"], [8, "about"], [9, "contact"]]) {
      await go(page, n);
      await wait(Number(process.env.SETTLE || 5000));
      await page.screenshot({ path: path.join(OUT, `${name}.png`) });
    }
    // Demos with a room (the Desk): step back from the screen.
    if (await page.$(".wd-room")) {
      await page.click(".wd-room");
      await wait(4000);
      await page.screenshot({ path: path.join(OUT, "room.png") });
    }
    await ctx.close();
  }
  if (want("phone")) {
    const { ctx, page } = await open(
      browser,
      { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
      "low",
    );
    await wait(4500);
    await page.screenshot({ path: path.join(OUT, "phone-intro.png") });
    await go(page, 2);
    await wait(5000);
    await page.screenshot({ path: path.join(OUT, "phone.png") });
    await ctx.close();
  }
  await browser.close();
})();
