/* eslint-disable @typescript-eslint/no-require-imports -- a plain Node (CommonJS) script, run outside the app */
/*
 * Screenshots of /room v3: the entrance (3 frames, held with
 * window.__roomIntroAt), wide night and day, each project object hovered,
 * the push-in (mid) and the monitor's site (home, three projects, About,
 * Contact), the whiteboard, the easter egg and the phone, plus a phone
 * viewport. Uses window.__roomPoint() to find objects on screen.
 *   PLAYWRIGHT_CORE=…/playwright-core node scripts/room-shots-v3.cjs <base-url> <out-dir> [only]
 */
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const fs = require("fs");
const path = require("path");

const BASE = process.argv[2] || "http://127.0.0.1:3320";
const OUT = process.argv[3] || "shots/room/v3";
const ONLY = process.argv[4] || "";
const SLUGS = ["still", "axa", "launches", "morning-brief", "feed", "keyhints", "family-dashboard"];

async function open(browser, ctxOpts, query = "") {
  const ctx = await browser.newContext({ ...ctxOpts, colorScheme: "dark" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.error("pageerror", e.message));
  page.on("console", (m) => m.type() === "error" && console.error("console", m.text()));
  await page.goto(`${BASE}/room${query}`, { waitUntil: "networkidle" });
  await page.evaluate(() => {
    localStorage.removeItem("room-v2-features");
    localStorage.setItem("room-v3-tier", "high");
  });
  await page.getByRole("button", { name: "Enter the studio" }).click();
  await page.waitForSelector(".room-stage[data-ready]", { timeout: 90000 });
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
const shot = (page, name) => {
  if (ONLY && !name.startsWith(ONLY)) return Promise.resolve();
  return page.screenshot({ path: path.join(OUT, `${name}.png`) });
};
const settle = (page, ms = 700) => page.waitForTimeout(ms);
const intro = (page, t) => page.evaluate((x) => window.__roomIntroAt(x), t);

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ args: ["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"] });

  const { ctx, page } = await open(browser, { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
  await page.mouse.move(720, 450);
  await setHour(page, 22);

  // The entrance, held at three moments: dark, the lamp on, settling.
  for (const [t, name] of [[0.3, "entrance-1-dark"], [1.2, "entrance-2-lamp"], [2.4, "entrance-3-settle"]]) {
    await intro(page, t);
    await settle(page, 600);
    await shot(page, name);
  }
  await intro(page, null);
  await intro(page, 3.8);
  await intro(page, null);
  await settle(page, 1200);
  await shot(page, "wide-night");

  // Each project object, hovered.
  for (const slug of SLUGS) {
    const p = await point(page, `thing:${slug}`);
    if (!p) continue;
    await page.mouse.move(p.x, p.y);
    await settle(page, 900);
    await shot(page, `object-${slug}`);
  }
  // The phone, lit (hovered), closer: a crop around it.
  const ph = await point(page, "thing:morning-brief");
  await page.mouse.move(ph.x, ph.y);
  await settle(page, 1200);
  if (!ONLY || "phone".startsWith(ONLY))
    await page.screenshot({ path: path.join(OUT, "phone.png"), clip: { x: Math.max(0, ph.x - 260), y: Math.max(0, ph.y - 180), width: 520, height: 360 } });
  await page.mouse.move(700, 80);

  // The whiteboard, cropped.
  const wb = await point(page, "whiteboard");
  await settle(page, 500);
  if (!ONLY || "whiteboard".startsWith(ONLY))
    await page.screenshot({ path: path.join(OUT, "whiteboard.png"), clip: { x: Math.max(0, wb.x - 340), y: Math.max(0, wb.y - 200), width: 680, height: 400 } });

  // The easter egg: type "studio".
  await page.keyboard.type("studio", { delay: 40 });
  await settle(page, 900);
  await shot(page, "easter-egg");
  await page.keyboard.type("studio", { delay: 40 }); // and back
  await settle(page, 400);

  // Day.
  await setHour(page, 12);
  await settle(page, 900);
  await shot(page, "wide-day");
  await setHour(page, 22);

  // The push-in, caught mid-flight, then the site.
  const p = await point(page, "thing:launches");
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(800);
  await shot(page, "zoom-mid");
  await arrive(page, "screen");
  await settle(page, 2600);
  await shot(page, "screen-project-launches");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await settle(page, 900);
  await shot(page, "screen-home");
  for (const slug of ["still", "morning-brief"]) {
    await page.locator(`.rs-nav [data-page="${slug}"]`).click();
    await settle(page, 3200);
    await shot(page, `screen-project-${slug}`);
  }
  await page.locator('.rs-nav [data-page="about"]').click();
  await settle(page, 700);
  await shot(page, "screen-about");
  await page.locator('.rs-nav [data-page="contact"]').click();
  await settle(page, 700);
  await shot(page, "screen-contact");
  await page.keyboard.press("Escape");
  await arrive(page, "wide");
  await ctx.close();

  const phone = await open(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await intro(phone.page, 3.8);
  await intro(phone.page, null);
  await settle(phone.page, 900);
  await shot(phone.page, "phone-wide");
  await phone.page.getByRole("button", { name: "Look at the screen" }).click();
  await arrive(phone.page, "screen");
  await settle(phone.page, 600);
  await shot(phone.page, "phone-screen-home");
  await phone.page.locator('.rs-nav [data-page="axa"]').click();
  await settle(phone.page, 3000);
  await shot(phone.page, "phone-screen-project");
  await phone.ctx.close();
  await browser.close();
})();
