/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v9 (1440×900): the wide view; close crops of the
 * slat wall, the plants and the floor (at a higher pixel ratio); the Lights
 * panel open; the Warm, Neutral and Night presets; and the panel on a phone.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v9.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v9";

async function open(browser, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("room-v2-features");
    localStorage.removeItem("room-v4-found");
    localStorage.removeItem("room-v9-lights");
    localStorage.setItem("room-v3-tier", "high");
    localStorage.setItem("room-v8-floorlamp", "arc");
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 90000 });
  await page.evaluate(() => window.__roomIntroAt(3.8));
  await page.evaluate(() => window.__roomIntroAt(null));
  await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill("22");
  await page.locator(".room-dev summary").click();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(2500);
  return { ctx, page };
}
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });

async function preset(page, label) {
  await page.getByRole("button", { name: "Lights" }).click();
  await page.locator(".rl-chip", { hasText: label }).click();
  await page.keyboard.press("Escape");
  await page.mouse.move(5, 5);
  await page.waitForTimeout(800);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });

  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await shot(page, "wide");
  await shot(page, "preset-warm");
  // The Lights panel, open on the Warm preset.
  await page.getByRole("button", { name: "Lights" }).click();
  await page.waitForTimeout(500);
  await shot(page, "lights-panel");
  await page.keyboard.press("Escape");
  await preset(page, "Neutral");
  await shot(page, "preset-neutral");
  await preset(page, "Night");
  await shot(page, "preset-night");
  await preset(page, "Dusk");
  await shot(page, "preset-dusk");
  await preset(page, "Warm");
  await ctx.close();

  // Close crops at a higher pixel ratio: the slat wall, the plants, the floor.
  const hi = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2.5 });
  await shot(hi.page, "slat-wall-close", { x: 0, y: 60, width: 560, height: 640 });
  await shot(hi.page, "plants-close", { x: 150, y: 160, width: 600, height: 520 });
  await shot(hi.page, "floor-close", { x: 0, y: 560, width: 760, height: 330 });
  await hi.ctx.close();

  // Phone: the Lights panel.
  const ph = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ph.page.getByRole("button", { name: "Lights" }).click();
  await ph.page.waitForTimeout(500);
  await shot(ph.page, "phone-lights");
  await ph.ctx.close();
  await browser.close();
})();
