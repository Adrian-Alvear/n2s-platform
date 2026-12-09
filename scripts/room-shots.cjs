/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v2 (desktop, plus the phone wide and monitor views):
 * wide day, wide night, lamp off, book hover, poster panel, monitor (list
 * and a book's project), the scroll tour's end. Uses the dev panel to set
 * the hour and window.__roomPoint() to find objects on screen.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots.cjs <base-url> <out-dir> [prefix]
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3002";
const OUT = process.argv[3] || "shots/room";
const PRE = process.argv[4] || "v2-";

async function open(browser, ctxOpts) {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  await page.goto(`${BASE}/room`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.removeItem("room-v2-features"));
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 60000 });
  return { ctx, page };
}
const setHour = async (page, h) => {
  const dev = page.locator(".room-dev");
  if (!(await dev.evaluate((d) => d.open))) await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill(String(h));
  await page.locator(".room-dev summary").click(); // close it again
  await page.waitForTimeout(300);
};
const arrive = (page, v) => page.waitForSelector(`.room-stage[data-arrived="${v}"]`, { timeout: 20000 });
const point = (page, name) => page.evaluate((n) => window.__roomPoint(n), name);
const shot = (page, name) => page.screenshot({ path: path.join(OUT, `${PRE}${name}.png`) });

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });

  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await page.mouse.move(720, 450);
  await setHour(page, 12);
  await page.waitForTimeout(900);
  await shot(page, "wide-day");
  await setHour(page, 22);
  await page.waitForTimeout(900);
  await shot(page, "wide-night");
  await setHour(page, 18.5);
  await shot(page, "wide-dusk");
  await setHour(page, 22);

  let p = await point(page, "lamp");
  await page.mouse.move(p.x, p.y);
  await page.waitForTimeout(400);
  await page.mouse.click(p.x, p.y);
  await page.mouse.move(700, 120);
  await page.waitForTimeout(500);
  await shot(page, "lamp-off");
  await page.mouse.click(p.x, p.y); // back on
  await page.mouse.move(700, 120);

  p = await point(page, "book2");
  await page.mouse.move(p.x, p.y + 10);
  await page.waitForTimeout(900);
  await shot(page, "book-hover");
  await page.mouse.click(p.x, p.y + 10);
  await arrive(page, "screen");
  await page.waitForTimeout(300);
  await shot(page, "monitor-book");
  await page.keyboard.press("Escape");
  await arrive(page, "wide");

  p = await point(page, "poster");
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(500);
  await shot(page, "poster-panel");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(page, "screen");
  await page.waitForTimeout(300);
  await shot(page, "monitor");
  await page.keyboard.press("Escape");
  await arrive(page, "wide");

  await page.evaluate(() => { window.__w = { n: 0, sum: 0 }; addEventListener("wheel", (e) => { __w.n++; __w.sum += e.deltaY; }, { passive: true }); });
  await page.getByRole("button", { name: "Scroll tour" }).click();
  await page.mouse.move(720, 450);
  for (let i = 0; i < 32; i++) {
    await page.mouse.wheel(0, 120);
    await page.waitForTimeout(60);
  }
  await page.waitForFunction(() => /End of the tour/.test(document.querySelector(".room-tour-hint")?.textContent ?? ""), null, { timeout: 15000 }).catch(async () => console.error("tour did not reach the end", await page.evaluate(() => JSON.stringify({ w: window.__w, a: document.querySelector(".room-stage").dataset }))));
  await page.waitForTimeout(800);
  await shot(page, "tour-end");
  await ctx.close();

  const phone = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await phone.page.waitForTimeout(900);
  await shot(phone.page, "phone-wide");
  await phone.page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(phone.page, "screen");
  await phone.page.waitForTimeout(300);
  await shot(phone.page, "phone-monitor");
  await phone.ctx.close();
  await browser.close();
})();
