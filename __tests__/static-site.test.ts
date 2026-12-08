import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HERO_MODE, SITE_MOTION } from "@/lib/site";

const ROOT = join(__dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(name) ? [p] : [];
  });
}

describe("static public site (HERO_MODE 'static')", () => {
  it("is the current mode, with motion off", () => {
    expect(HERO_MODE).toBe("static");
    expect(SITE_MOTION).toBe(false);
  });

  // The film and Lenis must only be reachable through the lazy loaders in
  // components/site/motion-backdrops.tsx; a static import anywhere in the
  // public routes would ship them (and three.js) to every visitor.
  it("never imports the film, Lenis or three.js statically from public routes", () => {
    const publicFiles = [
      ...files(join(ROOT, "app/(site)")),
      join(ROOT, "app/not-found.tsx"),
      join(ROOT, "app/layout.tsx"),
    ];
    for (const f of publicFiles) {
      const src = readFileSync(f, "utf8");
      expect(src, f).not.toMatch(/from\s+["'](@\/components\/film|lenis|three|@react-three|postprocessing)/);
    }
  });

  it("routes every motion backdrop through lazy imports", () => {
    const src = readFileSync(join(ROOT, "components/site/motion-backdrops.tsx"), "utf8");
    expect(src).toMatch(/^"use client";/);
    expect(src).not.toMatch(/^import .* from ["']@\/components\/(film|site)/m);
    expect(src).toContain('import("@/components/film/FilmBackdrop")');
  });
});
