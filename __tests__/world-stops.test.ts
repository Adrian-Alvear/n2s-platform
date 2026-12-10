import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { STOPS } from "@/app/motion/world/stops";
import { makePlan, makeTiles } from "@/app/motion/world/scene/plan";

/** World mode may only say what the site already says (see guide-tour.test.ts). */
const SOURCES = [
  "app/(site)/page.tsx",
  "app/(site)/work/page.tsx",
  "app/(site)/about/page.tsx",
  "app/(site)/contact/page.tsx",
  "components/site/site-nav.tsx",
  "lib/site.ts",
  "lib/about.ts",
  "lib/work-data.ts",
]
  .map((p) => {
    try {
      return readFileSync(join(process.cwd(), p), "utf8");
    } catch {
      return "";
    }
  })
  .join("\n");
const plain = (s: string) =>
  s.replace(/&rsquo;/g, "’").replace(/&amp;/g, "&").replace(/\{" "\}/g, " ").replace(/\s+/g, " ");
const SITE_TEXT = plain(SOURCES);

describe("world stops", () => {
  it("are intro, work, every public project, about, contact — in order", () => {
    expect(STOPS.map((s) => s.place)).toEqual([
      "intro",
      "work",
      ...publicWork(WORK).map(() => "project"),
      "about",
      "contact",
    ]);
  });

  it("only say what the site already says", () => {
    for (const s of STOPS) {
      for (const text of [s.sign, s.title, s.line]) {
        expect(SITE_TEXT, `${s.id}: "${text}"`).toContain(plain(text));
      }
    }
  });

  it("link to real routes", () => {
    for (const s of STOPS) expect(s.href).toMatch(/^\/(work(\/[a-z0-9-]+)?|about|contact)?$/);
  });
});

describe("world plan", () => {
  const plan = makePlan(STOPS);

  it("has a spot per stop and a kiosk per project", () => {
    expect(plan.spots).toHaveLength(STOPS.length);
    expect(plan.kiosks).toHaveLength(STOPS.filter((s) => s.place === "project").length);
  });

  it("puts the stops along the road in tour order", () => {
    for (let i = 1; i < plan.stopDist.length; i++) expect(plan.stopDist[i]!).toBeGreaterThan(plan.stopDist[i - 1]!);
    expect(plan.stopDist[0]).toBe(0);
    expect(plan.stopDist[plan.stopDist.length - 1]!).toBeCloseTo(plan.roadLength, 1);
  });

  it("builds an island under every stop, lighter on phones", () => {
    const tiles = makeTiles(plan);
    for (const sp of plan.spots) {
      const near = tiles.some((t) => (t.x - sp.at.x) ** 2 + (t.z - sp.at.z) ** 2 < 0.5 && t.kind !== "rim");
      expect(near).toBe(true);
    }
    expect(makeTiles(plan, true).length).toBeLessThan(tiles.length);
  });
});
