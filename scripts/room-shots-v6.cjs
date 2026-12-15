/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v6: the wide night, the mushroom lamp left of the
 * window and the chair (crops), the push-in mid-flight, and K15 on the
 * monitor (SHOTS_ONLY_ROOM=1 stops after the room).
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v6.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v6";

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("room-v2-features");
    localStorage.removeItem("room-v4-found");
    localStorage.setItem("room-v3-tier", "high");
  });
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 90000 });
  await page.evaluate(() => window.__roomIntroAt(3.8));
  await page.evaluate(() => window.__roomIntroAt(null));
  await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill("22");
  await page.locator(".room-dev summary").click();
  await page.mouse.move(60, 780);
  await page.waitForTimeout(4200);
  const shot = (name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });
  await shot("wide");
  const lamp = await page.evaluate(() => window.__roomPoint("floorLamp"));
  await shot("lamp-by-window", { x: 0, y: Math.max(0, lamp.y - 300), width: 760, height: 560 });
  const chair = await page.evaluate(() => window.__roomPoint("chair"));
  await shot("chair-close", { x: Math.max(0, chair.x - 420), y: Math.max(0, chair.y - 360), width: 840, height: 620 });
  if (process.env.SHOTS_ONLY_ROOM) return browser.close();

  await page.getByRole("button", { name: "Look at the screen" }).click();
  await page.waitForTimeout(800);
  await shot("zoom-mid");
  await page.waitForSelector('.room-stage[data-arrived="screen"]', { timeout: 30000 });
  await page.waitForTimeout(3000);
  await shot("k15-screen");
  await browser.close();
})();
