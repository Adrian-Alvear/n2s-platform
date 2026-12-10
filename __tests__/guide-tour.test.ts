import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { TOUR, buildTour, tourProjects } from "@/app/motion/guide/tour";

/**
 * The guide may only say what the site already says. Every line of every
 * stop must appear verbatim in the site's own sources: the real pages under
 * app/(site) or the data they render (lib/).
 */
const root = process.cwd();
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
      return readFileSync(join(root, p), "utf8");
    } catch {
      return "";
    }
  })
  .join("\n");

/** JSX text → plain: entities decoded, line breaks and indentation collapsed. */
const plain = (s: string) =>
  s
    .replace(/&rsquo;/g, "’")
    .replace(/&lsquo;/g, "‘")
    .replace(/&amp;/g, "&")
    .replace(/\{" "\}/g, " ")
    .replace(/\s+/g, " ");
const SITE_TEXT = plain(SOURCES);

describe("guide tour", () => {
  it("has the intro, the work list, two projects, about and contact, in order", () => {
    expect(TOUR.map((s) => s.id)).toEqual([
      "intro",
      "work",
      ...tourProjects().map((w) => `project-${w.slug}`),
      "about",
      "contact",
    ]);
    expect(tourProjects()).toHaveLength(2);
  });

  it("only says what the site already says", () => {
    for (const stop of buildTour()) {
      for (const text of [stop.sign, stop.title, stop.line]) {
        expect(SITE_TEXT, `${stop.id}: "${text}"`).toContain(plain(text));
      }
    }
  });

  it("points each stop at a real route", () => {
    for (const stop of TOUR) expect(stop.href).toMatch(/^\/(work(\/[a-z0-9-]+)?|about|contact)?$/);
  });
});
