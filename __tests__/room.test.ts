import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { buildRoom, channels, SCREEN } from "@/app/room/room-geometry";
import { PALETTES, paletteAt, phaseName } from "@/app/room/room-material";
import { loadStudioStatus, parseStudioStatus, slotStates } from "@/app/room/studio-status";
import sitemap from "@/app/sitemap";

describe("/room", () => {
  it("bakes finite light channels for every mesh", () => {
    const g = buildRoom(7);
    expect(g.books).toHaveLength(7);
    for (const geo of [g.room, g.monitor, g.lamp, g.poster, g.notepad, g.figure, ...g.books.map((b) => b.geometry)]) {
      const n = geo.attributes.position!.count;
      for (const k of ["albedo", "aL1", "aL2", "aId"]) {
        const a = geo.attributes[k] as THREE.BufferAttribute;
        expect(a.count).toBe(n);
        expect((a.array as Float32Array).every(Number.isFinite)).toBe(true);
      }
      expect(geo.attributes.normal).toBeUndefined();
    }
  });

  it("pools the lamp on the desk and the sun under the window", () => {
    const up = new THREE.Vector3(0, 1, 0);
    expect(channels(new THREE.Vector3(-0.5, 0.75, -1.6), up).lamp).toBeGreaterThan(
      channels(new THREE.Vector3(1.5, 0.75, -1.6), up).lamp * 5,
    );
    // Floor point lit by the sun's patch vs. one well outside it.
    const lit = channels(new THREE.Vector3(-0.8, 0, -1.3), up).win;
    const dark = channels(new THREE.Vector3(1.5, 0, 1.5), up).win;
    expect(lit).toBeGreaterThan(dark * 3);
  });

  it("follows the hour: day is brighter than night, phases in order", () => {
    expect(paletteAt(12).sky.r).toBeCloseTo(PALETTES.day.sky.r);
    expect(paletteAt(2).sky.r).toBeCloseTo(PALETTES.night.sky.r);
    expect(paletteAt(12).win.r).toBeGreaterThan(paletteAt(23).win.r * 3);
    expect([3, 6.5, 12, 18.5].map(phaseName)).toEqual(["night", "dawn", "day", "dusk"]);
  });

  it("keeps the screen at the 1.6 aspect the HTML is laid out for", () => {
    expect(SCREEN.width / SCREEN.height).toBeCloseTo(1.6);
  });

  it("is noindex and not in the sitemap", () => {
    // Read as text: the page module pulls in next/font and CSS, which only
    // the Next compiler handles.
    const page = readFileSync("app/room/page.tsx", "utf8");
    expect(page).toMatch(/robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
    expect(sitemap().some((e) => e.url.includes("/room"))).toBe(false);
  });
});

describe("live studio adapter", () => {
  it("keeps counts only, and drops anything else an endpoint sends", () => {
    const s = parseStudioStatus(
      { asOf: "2026-12-09T15:00:00Z", agents: { working: 2.7, waiting: -1, done: "4", project: "secret" }, sessions: ["x"] },
      "hub",
    );
    expect(s).toEqual({ source: "hub", asOf: "2026-12-09T15:00:00Z", counts: { working: 2, waiting: 0, done: 0 } });
    expect(JSON.stringify(s)).not.toContain("secret");
    expect(parseStudioStatus({ nope: 1 }, "hub")).toBeNull();
  });

  it("reads the labelled sample when no endpoint is set", async () => {
    const s = await loadStudioStatus("");
    expect(s?.source).toBe("sample");
    expect(s!.counts.working).toBeGreaterThan(0);
  });

  it("fills shelf slots working → waiting → done, capped", () => {
    expect(slotStates({ working: 2, waiting: 1, done: 9 }, 5)).toEqual(["working", "working", "waiting", "done", "done"]);
  });
});
