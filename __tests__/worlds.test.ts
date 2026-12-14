import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ABOUT } from "@/lib/about";
import { publicWork } from "@/lib/content";
import { SERVICES, SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";
import { CONTACT_LINE, STOPS } from "@/app/motion/worlds/_kit/stops";
import { ease, makeRig, setTarget, stepRig } from "@/app/motion/worlds/_kit/rig";

describe("World demo stops", () => {
  it("visit the intro, every public project in site order, About and Contact", () => {
    expect(STOPS.map((s) => s.key)).toEqual(["intro", ...publicWork(WORK).map((w) => w.slug), "about", "contact"]);
  });

  it("carry only the site's own words", () => {
    const work = publicWork(WORK);
    for (const s of STOPS) {
      if (s.kind === "intro") expect(s.line).toBe(SITE.positioning);
      if (s.kind === "project") {
        const w = work.find((x) => x.slug === s.key)!;
        expect(s.project.title).toBe(w.title);
        expect(s.project.summary).toBe(w.summary);
      }
      if (s.kind === "about") {
        expect(s.title).toBe(ABOUT.name);
        expect(s.services).toEqual(SERVICES.map((x) => ({ title: x.title, body: x.body })));
      }
      if (s.kind === "contact") expect(s.email).toBe(SITE.email);
    }
  });

  it("quote the contact page's sentence verbatim", () => {
    const page = readFileSync("app/(site)/contact/page.tsx", "utf8").replace(/\s+/g, " ").replace(/&rsquo;/g, "’");
    expect(page).toContain(CONTACT_LINE);
  });
});

describe("World camera clock", () => {
  it("eases from 0 to 1 without overshoot", () => {
    expect(ease(0)).toBe(0);
    expect(ease(1)).toBe(1);
    for (let t = 0; t <= 1; t += 0.05) expect(ease(t)).toBeLessThanOrEqual(1);
  });

  it("flies to a new stop over time, and cuts when motion is reduced", () => {
    const rig = makeRig(false);
    setTarget(rig, 3, 0);
    stepRig(rig, rig.dur / 2);
    expect(rig.p).toBeGreaterThan(0);
    expect(rig.p).toBeLessThan(3);
    stepRig(rig, rig.dur + 1);
    expect(rig.p).toBe(3);

    const still = makeRig(true);
    expect(still.intro).toBe(1);
    setTarget(still, 5, 0);
    expect(still.p).toBe(5);
  });
});

describe("Night Studio Desk intro", () => {
  it("keeps the room dark, then the lamp, then the screen", async () => {
    const { lampOn, screenOn, LAMP_AT, SCREEN_AT } = await import("../app/motion/worlds/desk/place");
    expect(lampOn(0)).toBe(0);
    expect(lampOn(LAMP_AT - 0.01)).toBe(0);
    expect(lampOn(1)).toBe(1);
    expect(screenOn(SCREEN_AT)).toBe(0);
    expect(screenOn(1)).toBe(1);
    expect(LAMP_AT).toBeLessThan(SCREEN_AT);
  });
  it("can run a longer intro without changing the default", async () => {
    const { makeRig, startIntro, stepRig, INTRO_S } = await import("../app/motion/worlds/_kit/rig");
    const short = makeRig(false);
    const long = makeRig(false, 7);
    expect(short.introS).toBe(INTRO_S);
    startIntro(short, 0);
    startIntro(long, 0);
    stepRig(short, 3600);
    stepRig(long, 3600);
    expect(short.intro).toBe(1);
    expect(long.intro).toBeCloseTo(3.6 / 7);
  });
});
