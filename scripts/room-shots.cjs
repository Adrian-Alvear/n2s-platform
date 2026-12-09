/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room: the light page, the wide room, the monitor view
 * (desktop), and the same on a phone. Usage:
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3002";
const OUT = process.argv[3] || "shots/room";

const PROFILES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true },
};

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  for (const [name, prof] of Object.entries(PROFILES)) {
    const ctx = await browser.newContext({ ...prof, colorScheme: "dark" });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => console.error(name, "pageerror", e.message));
    page.on("console", (m) => m.type() === "error" && console.error(name, "console", m.text()));
    await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
    await page.screenshot({ path: path.join(OUT, `${name}-0-page.png`) });
    await page.getByRole("button", { name: "Enter the studio" }).click();
    await page.waitForSelector(".room-stage[data-ready]", { timeout: 60000 });
    await page.mouse.move(prof.viewport.width * 0.3, prof.viewport.height * 0.4);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: path.join(OUT, `${name}-1-wide.png`) });
    await page.getByRole("button", { name: "Look at the screen" }).click();
    await page.waitForTimeout(1800);
    await page.screenshot({ path: path.join(OUT, `${name}-2-screen.png`) });
    await ctx.close();
  }
  await browser.close();
})();
