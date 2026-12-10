import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  STATUS_LABEL,
  caseStudies,
  featuredWork,
  findWork,
  isLab,
  publicWork,
  stackAcross,
  type Work,
} from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { ABOUT } from "@/lib/about";
import { CLIPS } from "@/app/motion/clips";

const ROOT = process.cwd();

/** Width and height from a WebP header (VP8, VP8L or VP8X). */
function webpSize(file: string): [number, number] {
  const b = readFileSync(file);
  expect(b.toString("ascii", 0, 4) + b.toString("ascii", 8, 12)).toBe("RIFFWEBP");
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)];
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return [1 + (bits & 0x3fff), 1 + ((bits >> 14) & 0x3fff)];
  }
  return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
}

const base: Work = {
  slug: "example",
  title: "Example",
  summary: "A summary.",
  year: 2026,
  status: "prototype",
  problem: "A problem.",
  built: ["A thing"],
  howItWorks: ["It works"],
  stack: ["TypeScript"],
  decisions: [],
  shots: [],
  links: [],
  visibility: "public",
};

const fixtures: Work[] = [
  { ...base, slug: "a", featured: true, stack: ["TypeScript", "Next.js"] },
  { ...base, slug: "b", stack: ["Next.js", "Workers"] },
  { ...base, slug: "hidden", visibility: "private", featured: true },
  { ...base, slug: "for-a-client", client: "Acme" },
];

describe("the registry", () => {
  it("holds the projects from the brief, each once", () => {
    const slugs = WORK.map((w) => w.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of ["still", "axa", "feed", "launches", "keyhints", "morning-brief", "family-dashboard"]) {
      expect(slugs).toContain(slug);
    }
  });

  it("states every status with a known label", () => {
    for (const w of WORK) expect(STATUS_LABEL[w.status]).toBeTruthy();
  });

  it("fills the case-study fields for every project", () => {
    for (const w of WORK) {
      expect(w.summary.length, w.slug).toBeGreaterThan(20);
      expect(w.problem.length, w.slug).toBeGreaterThan(20);
      expect(w.built.length, w.slug).toBeGreaterThan(0);
      expect(w.howItWorks.length, w.slug).toBeGreaterThan(0);
      expect(w.stack.length, w.slug).toBeGreaterThan(0);
    }
  });

  it("is all Lab work — no client is claimed (§8)", () => {
    expect(caseStudies(WORK)).toEqual([]);
    for (const w of WORK) expect(w.outcome, w.slug).toBeUndefined();
  });
});

describe("media is real", () => {
  it("every screenshot exists in public/ at the dimensions the record states", () => {
    for (const w of WORK) {
      for (const s of w.shots) {
        expect(s.src.startsWith(`/work/${w.slug}/`), s.src).toBe(true);
        const file = join(ROOT, "public", s.src);
        expect(existsSync(file), s.src).toBe(true);
        expect(webpSize(file), s.src).toEqual([s.width, s.height]);
        expect(s.alt.length, s.src).toBeGreaterThan(10);
      }
    }
  });

  it("a demo video appears only once a real file exists", () => {
    for (const w of WORK) {
      if (!w.video) continue;
      expect(existsSync(join(ROOT, "public", w.video.src)), w.video.src).toBe(true);
    }
  });

  it("keeps screenshots and clips light", () => {
    for (const dir of readdirSync(join(ROOT, "public/work"))) {
      for (const f of readdirSync(join(ROOT, "public/work", dir))) {
        // app clips (app/motion/clips.ts) have their own budget: at most 1.5 MB each
        const max = /^clip\.(mp4|webm)$/.test(f) ? 1_500_000 : 250_000;
        expect(statSync(join(ROOT, "public/work", dir, f)).size, `${dir}/${f}`).toBeLessThan(max);
      }
    }
  });

  it("has every app clip's files, for a real project", () => {
    for (const [slug, c] of Object.entries(CLIPS)) {
      expect(WORK.some((w) => w.slug === slug), slug).toBe(true);
      for (const src of [c!.mp4, c!.webm, c!.poster]) {
        expect(src.startsWith(`/work/${slug}/`), src).toBe(true);
        expect(existsSync(join(ROOT, "public", src)), src).toBe(true);
      }
      expect(c!.seconds).toBeGreaterThanOrEqual(4);
      expect(c!.seconds).toBeLessThanOrEqual(8.5);
    }
  });
});

describe("privacy", () => {
  it("the family dashboard names no one and states no amounts", () => {
    const text = JSON.stringify(WORK.find((w) => w.slug === "family-dashboard"));
    expect(text).not.toMatch(/Javi|Yazmi/i);
    expect(text).not.toMatch(/[$€£]\s?\d|\d+\s?(USD|CAD|dollars)/i);
    expect(WORK.find((w) => w.slug === "family-dashboard")?.shots).toEqual([]);
  });

  it("links only to public https destinations", () => {
    for (const w of WORK) for (const l of w.links) expect(l.href).toMatch(/^https:\/\//);
    expect(ABOUT.links.github).toMatch(/^https:\/\/github\.com\//);
  });
});

describe("no public link points at the dev-only demos", () => {
  it("nothing under app/(site), components or lib links to /demo", () => {
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(tsx?|mdx?)$/.test(name) && /["'`]\/demo\//.test(readFileSync(p, "utf8"))) offenders.push(p);
      }
    };
    for (const dir of ["app/(site)", "components", "lib"]) walk(join(ROOT, dir));
    expect(offenders).toEqual([]);
  });
});

describe("selectors", () => {
  it("a Lab piece is work with no client", () => {
    expect(isLab(base)).toBe(true);
    expect(isLab({ ...base, client: "Acme" })).toBe(false);
  });

  it("private work never reaches a listing or a slug", () => {
    expect(publicWork(fixtures).map((w) => w.slug)).not.toContain("hidden");
    expect(featuredWork(fixtures).map((w) => w.slug)).toEqual(["a"]);
    expect(findWork("hidden", fixtures)).toBeUndefined();
    expect(findWork("b", fixtures)?.slug).toBe("b");
  });

  it("collects the stack across work without repeats, in order", () => {
    expect(stackAcross(fixtures)).toEqual(["TypeScript", "Next.js", "Workers"]);
  });

  it("is empty-safe", () => {
    expect(publicWork([])).toEqual([]);
    expect(featuredWork([])).toEqual([]);
    expect(findWork("x", [])).toBeUndefined();
  });
});
