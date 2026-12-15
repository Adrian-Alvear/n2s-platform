/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v8: the hover label on four books, the drawer and a
 * night-table object (1440×900), each standing lamp on (Arc, Globe pole,
 * Mushroom), and a phone press on a book.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v8.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v8";

async function open(browser, ctxOpts, lamp = "arc") {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
  await page.evaluate((k) => {
    localStorage.removeItem("room-v2-features");
    localStorage.removeItem("room-v4-found");
    localStorage.setItem("room-v3-tier", "high");
    localStorage.setItem("room-v8-floorlamp", k);
  }, lamp);
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 90000 });
  await page.evaluate(() => window.__roomIntroAt(3.8));
  await page.evaluate(() => window.__roomIntroAt(null));
  await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill("22");
  await page.locator(".room-dev summary").click();
  return { ctx, page };
}
const point = (page, name) => page.evaluate((n) => window.__roomPoint(n), name);
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 };
  const { ctx, page } = await open(browser, desk);
  await page.mouse.move(60, 780);
  await page.waitForTimeout(4000);
  await shot(page, "lamp-arc");

  const hover = async (name, file) => {
    const p = await point(page, name);
    await page.mouse.move(p.x, p.y, { steps: 6 });
    await page.waitForTimeout(700);
    await shot(page, file);
    await page.mouse.move(60, 780);
    await page.waitForTimeout(400);
  };
  for (const i of [0, 2, 4, 6]) await hover(`book${i}`, `hover-book-${i + 1}`);
  await hover("drawer", "hover-drawer");
  await hover("thing:family-dashboard", "hover-night-table");
  await ctx.close();

  for (const [kind, file] of [
    ["globe", "lamp-globe-pole"],
    ["mushroom", "lamp-mushroom"],
  ]) {
    const o = await open(browser, desk, kind);
    await o.page.mouse.move(60, 780);
    await o.page.waitForTimeout(4000);
    await shot(o.page, file);
    await o.ctx.close();
  }

  // A phone: a finger held on a book shows its label.
  const ph = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await ph.page.waitForTimeout(1500);
  const b = await point(ph.page, "book2");
  const cdp = await ph.ctx.newCDPSession(ph.page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x, y: b.y }] });
  await ph.page.waitForTimeout(700);
  await shot(ph.page, "phone-hover-book");
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  await ph.ctx.close();
  await browser.close();
})();
