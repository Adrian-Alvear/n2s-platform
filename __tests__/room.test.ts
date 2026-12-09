import * as THREE from "three";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { bake, buildRoom, SCREEN } from "@/app/room/room-geometry";
import sitemap from "@/app/sitemap";

describe("/room", () => {
  it("bakes finite, in-range vertex colours for both meshes", () => {
    const { room, monitor } = buildRoom();
    for (const g of [room, monitor]) {
      const c = g.attributes.color as THREE.BufferAttribute;
      expect(c.count).toBe(g.attributes.position!.count);
      expect(g.attributes.normal).toBeUndefined(); // MeshBasicMaterial needs none
      for (const v of c.array as Float32Array) {
        expect(Number.isFinite(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThan(1.5);
      }
    }
  });

  it("lights the desk under the lamp more than the far corner floor", () => {
    const up = new THREE.Vector3(0, 1, 0);
    const albedo = new THREE.Color("#808080");
    const underLamp = bake(new THREE.Vector3(-0.5, 0.75, -1.6), up, albedo).r;
    const corner = bake(new THREE.Vector3(-2.2, 0.01, -2.0), up, albedo).r;
    expect(underLamp).toBeGreaterThan(corner * 2);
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
