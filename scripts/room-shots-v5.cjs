/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v5: the wide night in the new warm lighting, each
 * lamp on and off, the night table's labels, the push-in, Still on the
 * monitor (its New tab page with the K15 stage on three projects, a case
 * page scrolled, About, Contact), and a phone.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v5.cjs <base-url> <out-dir>
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v5";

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
  await page.locator(".room-dev summary").click();
  await page.getByLabel("Preview hour").fill(String(h));
  await page.locator(".room-dev summary").click();
  await page.waitForTimeout(400);
};
const arrive = (page, v) => page.waitForSelector(`.room-stage[data-arrived="${v}"]`, { timeout: 30000 });
const point = (page, name) => page.evaluate((n) => window.__roomPoint(n), name);
const shot = (page, name, clip) => page.screenshot({ path: path.join(OUT, `${name}.png`), clip });
const wait = (page, ms = 700) => page.waitForTimeout(ms);
const away = (page) => page.mouse.move(60, 780);
async function click(page, name) {
  const p = await point(page, name);
  await page.mouse.click(p.x, p.y);
  await away(page);
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });
  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await setHour(page, 22);
  await away(page);
  await wait(page, 4200);
  await shot(page, "wide-night");

  // Each lamp: on (as it is), then off.
  for (const [name, spot] of [
    ["desk-lamp", "lamp"],
    ["pendants", "pendants"],
    ["floor-lamp", "floorLamp"],
    ["track-spots", "track"],
  ]) {
    await shot(page, `${name}-on`);
    await click(page, spot);
    await wait(page, 900);
    await shot(page, `${name}-off`);
    await click(page, spot);
    await wait(page, 500);
  }
  await click(page, "lamp");
  await click(page, "pendants");
  await click(page, "floorLamp");
  await click(page, "track");
  await wait(page, 900);
  await shot(page, "all-lamps-off");
  for (const s of ["lamp", "pendants", "floorLamp", "track"]) await click(page, s);
  await wait(page, 900);

  // Labels on the night table: above the display, never over a neighbour.
  for (const slug of ["family-dashboard", "morning-brief", "keyhints", "still"]) {
    const p = await point(page, `thing:${slug}`);
    await page.mouse.move(p.x, p.y);
    await wait(page, 700);
    const t = await point(page, "table");
    await shot(page, `label-${slug}`, { x: Math.max(0, t.x - 450), y: Math.max(0, t.y - 380), width: 900, height: 560 });
  }
  await away(page);
  await shot(page, "found-counter", { x: 0, y: 800, width: 720, height: 100 });

  // Still on the monitor.
  await page.getByRole("button", { name: "Look at the screen" }).click();
  await page.waitForTimeout(800);
  await shot(page, "zoom-mid");
  await arrive(page, "screen");
  await wait(page, 2600);
  await shot(page, "still-newtab-1");
  const home = page.locator(".room-screen .sb-home");
  for (const n of [2, 3]) {
    await page.locator(".room-screen .sb-k15-nav button[aria-label='Next project']").click();
    await wait(page, 3800);
    await shot(page, `still-newtab-${n}`);
  }
  await home.locator(".sb-k15-open").click();
  await wait(page, 2400);
  await page.evaluate(() => document.querySelector(".room-screen .sb-frame").contentWindow.scrollTo(0, 1100));
  await wait(page, 700);
  await shot(page, "still-case-scrolled");
  await page.locator(".room-screen .sb-tab", { hasText: "About" }).click();
  await wait(page, 1800);
  await shot(page, "still-about");
  await page.locator(".room-screen .sb-tab", { hasText: "Contact" }).click();
  await wait(page, 1800);
  await shot(page, "still-contact");
  // Ctrl+L: the address field, typed into.
  await page.keyboard.press("Control+l");
  await page.keyboard.type("work");
  await wait(page, 300);
  await shot(page, "still-address", { x: 0, y: 0, width: 720, height: 260 });
  await page.keyboard.press("Enter");
  await wait(page, 1800);
  await shot(page, "still-work");
  await page.locator(".room-screen .sb-dock .sb-stand").click();
  await arrive(page, "wide");
  await ctx.close();

  // A phone: wide, then Still full screen (its tabs folded into a bar).
  const phone = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await setHour(phone.page, 22);
  await wait(phone.page, 1500);
  await shot(phone.page, "phone-wide");
  await phone.page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(phone.page, "screen");
  await wait(phone.page, 2600);
  await shot(phone.page, "phone-still");
  await phone.page.locator(".room-browser-full .sb-toggle").click();
  await wait(phone.page, 400);
  await shot(phone.page, "phone-still-tabs");
  await phone.ctx.close();
  await browser.close();
})();
