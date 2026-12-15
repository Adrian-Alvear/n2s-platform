/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v7: the wide night, the new tiered desk lamp close
 * (on and off), the computer close-up on two projects, the keyboard with a
 * key held down, and the phone close-up.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v7.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v7";

async function open(browser, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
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
  return { ctx, page };
}
const arrive = (page, v) => page.waitForSelector(`.room-stage[data-arrived="${v}"]`, { timeout: 30000 });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  const shot = (p, name, clip) => p.screenshot({ path: path.join(OUT, `${name}.png`), clip });
  await page.mouse.move(60, 780);
  await page.waitForTimeout(4200);
  await shot(page, "wide");

  // The desk lamp, close: on, then off (a click on it), then on again.
  const lamp = await page.evaluate(() => window.__roomPoint("lamp"));
  const crop = { x: Math.max(0, lamp.x - 300), y: Math.max(0, lamp.y - 260), width: 600, height: 460 };
  await shot(page, "lamp-on", crop);
  await page.mouse.click(lamp.x, lamp.y);
  await page.mouse.move(60, 780);
  await page.waitForTimeout(900);
  await shot(page, "lamp-off", crop);
  await page.mouse.click(lamp.x, lamp.y);
  await page.mouse.move(60, 780);
  await page.waitForTimeout(700);

  // At the computer: K15 on two projects, then a key held down.
  await page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(page, "screen");
  await page.waitForTimeout(3000);
  await shot(page, "closeup-1");
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(3200);
  await shot(page, "closeup-2");
  await page.keyboard.down("KeyF");
  await page.keyboard.down("KeyJ");
  await page.waitForTimeout(250);
  await shot(page, "keyboard-press", { x: 260, y: 640, width: 920, height: 260 });
  await page.keyboard.up("KeyF");
  await page.keyboard.up("KeyJ");
  await ctx.close();

  // A phone: the close-up (the screen fills more of the view).
  const phone = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await phone.page.waitForTimeout(1200);
  await phone.page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(phone.page, "screen");
  await phone.page.waitForTimeout(3000);
  await shot(phone.page, "phone-closeup");
  await phone.ctx.close();
  await browser.close();
})();
