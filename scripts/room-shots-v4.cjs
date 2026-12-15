/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v4: wide night with the books and the night table,
 * each night-table object hovered, each interaction before and after, the
 * found counter, the real site in the monitor's browser (home, /work, two
 * case pages scrolled, about, contact), and a phone.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v4.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v4";
const TABLE = ["launches", "family-dashboard", "still", "feed", "morning-brief", "keyhints", "axa"];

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
  return { ctx, page };
}
const setHour = async (page, h) => {
  const dev = page.locator(".room-dev");
  if (!(await dev.evaluate((d) => d.open))) await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill(String(h));
  await page.locator(".room-dev summary").click();
  await page.waitForTimeout(400);
};
const arrive = (page, v) => page.waitForSelector(`.room-stage[data-arrived="${v}"]`, { timeout: 30000 });
const point = (page, name) => page.evaluate((n) => window.__roomPoint(n), name);
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });
const wait = (page, ms = 700) => page.waitForTimeout(ms);
const away = (page) => page.mouse.move(720, 60);
async function click(page, name) {
  const p = await point(page, name);
  await page.mouse.click(p.x, p.y);
  await away(page);
}
/** A clip around a point, kept inside the viewport. */
const around = (p, w, h, vw = 1440, vh = 900) => ({
  x: Math.min(Math.max(0, p.x - w / 2), vw - w),
  y: Math.min(Math.max(0, p.y - h / 2), vh - h),
  width: w,
  height: h,
});

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await setHour(page, 22);
  await away(page);
  await wait(page, 4200); // the hint dots appear once the entrance has settled
  await shot(page, "wide-night");

  // The night table, each object hovered (and AXA's terminal on the shelf).
  for (const slug of TABLE) {
    const p = await point(page, `thing:${slug}`);
    await page.mouse.move(p.x, p.y);
    await wait(page, 900);
    await shot(page, `table-${slug}`, slug === "axa" ? around(p, 900, 560) : around(await point(page, "table"), 900, 560));
  }
  // A book, hovered.
  const bk = await point(page, "book2");
  await page.mouse.move(bk.x, bk.y + 8);
  await wait(page, 900);
  await shot(page, "book-hover", around(bk, 900, 560));
  await away(page);

  // Interactions, before and after.
  const pair = async (name, spot, w = 900, h = 560, settle = 1600) => {
    const p = await point(page, spot);
    await wait(page, 300);
    await shot(page, `${name}-before`, around(p, w, h));
    await click(page, spot);
    await wait(page, settle);
    await shot(page, `${name}-after`, around(p, w, h));
  };
  await pair("blind", "blind");
  await pair("light-switch", "switch", 1440, 900);
  await pair("lamp", "lamp");
  await click(page, "lamp"); // back on
  const ch = await point(page, "chair");
  await shot(page, "chair-before", around(ch, 900, 700));
  await page.mouse.click(ch.x, ch.y);
  await away(page);
  await wait(page, 450);
  await shot(page, "chair-spinning", around(ch, 900, 700));
  await wait(page, 2500);
  await pair("record", "record");
  await pair("drawer", "drawer", 1440, 900, 1200);
  await page.keyboard.press("Escape");
  await wait(page, 600);

  // Draw on the board.
  await click(page, "whiteboard");
  await arrive(page, "board");
  await wait(page, 500);
  await shot(page, "board-before");
  const wb = await point(page, "whiteboard");
  await page.mouse.move(wb.x - 300, wb.y + 150);
  await page.mouse.down();
  for (let i = 0; i <= 40; i++) await page.mouse.move(wb.x - 300 + i * 12, wb.y + 150 + Math.sin(i / 4) * 40);
  await page.mouse.up();
  await page.mouse.move(wb.x + 240, wb.y + 100);
  await page.mouse.down();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    await page.mouse.move(wb.x + 240 + Math.cos(a) * 70, wb.y + 140 + Math.sin(a) * 50);
  }
  await page.mouse.up();
  await wait(page, 400);
  await shot(page, "board-after");
  await page.keyboard.press("Escape");
  await arrive(page, "wide");

  // The egg, then the counter.
  await page.keyboard.type("studio", { delay: 40 });
  await wait(page, 900);
  await shot(page, "found-counter", { x: 0, y: 800, width: 720, height: 100 });
  await shot(page, "wide-after");
  await page.keyboard.type("studio", { delay: 40 });

  // The real site on the monitor.
  await page.getByRole("button", { name: "Look at the screen" }).click();
  await page.waitForTimeout(700);
  await shot(page, "browser-zoom-mid");
  await arrive(page, "screen");
  const frame = page.frameLocator(".room-screen .rb-frame");
  await frame.locator("body").waitFor();
  await wait(page, 1500);
  await shot(page, "browser-home");
  await frame.getByRole("link", { name: "Work", exact: true }).first().click();
  await wait(page, 1800);
  await shot(page, "browser-work");
  const scrollShot = async (name, y) => {
    await page.evaluate((yy) => document.querySelector(".room-screen .rb-frame").contentWindow.scrollTo(0, yy), y);
    await wait(page, 600);
    await shot(page, name);
  };
  await page.keyboard.press("Escape");
  await arrive(page, "wide");
  await click(page, "thing:launches");
  await arrive(page, "screen");
  await wait(page, 2200);
  await scrollShot("browser-case-launches", 0);
  await scrollShot("browser-case-launches-scrolled", 1100);
  await page.keyboard.press("Escape");
  await arrive(page, "wide");
  await click(page, "book0");
  await arrive(page, "screen");
  await wait(page, 2200);
  await scrollShot("browser-case-still-scrolled", 1400);
  await frame.getByRole("link", { name: "About", exact: true }).first().click();
  await wait(page, 1800);
  await shot(page, "browser-about");
  await frame.getByRole("link", { name: "Contact", exact: true }).first().click();
  await wait(page, 1800);
  await shot(page, "browser-contact");
  await page.locator(".rb-bar button", { hasText: "Stand up" }).click();
  await arrive(page, "wide");
  await ctx.close();

  // A phone: wide, then the page full screen.
  const phone = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await wait(phone.page, 1200);
  await shot(phone.page, "phone-wide");
  await phone.page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(phone.page, "screen");
  await phone.page.frameLocator(".room-browser-full .rb-frame").locator("body").waitFor();
  await wait(phone.page, 1800);
  await shot(phone.page, "phone-browser");
  await phone.ctx.close();
  await browser.close();
})();
