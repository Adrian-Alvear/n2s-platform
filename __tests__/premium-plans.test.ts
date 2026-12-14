import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { galleryPlan, HALL, SLAB } from "@/app/motion/world/gallery/plan";
import { glassPlan } from "@/app/motion/world/glass/plan";
import { TIERS } from "@/app/motion/world/premium/quality";
import { makeRail } from "@/app/motion/world/premium/rail";
import { STOPS } from "@/app/motion/world/stops";

/** The premium demos' authored layouts (Dark Gallery, Glass Figure). Their text is STOPS, checked in world-stops.test.ts. */
const projects = STOPS.filter((s) => s.place === "project").length;

/** Sample the rail between every pair of stops. */
function railSamples(poses: ReturnType<typeof galleryPlan>["poses"]) {
  const rail = makeRail(poses);
  const out: THREE.Vector3[] = [];
  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();
  for (let p = 0; p <= poses.length - 1 + 1e-9; p += 0.05) {
    rail.at(p, pos, look);
    out.push(pos.clone());
  }
  return out;
}

describe("Dark Gallery plan", () => {
  const plan = galleryPlan(STOPS);
  it("has a pose per stop and a bay per project", () => {
    expect(plan.poses).toHaveLength(STOPS.length);
    expect(plan.bays).toHaveLength(projects);
  });
  it("keeps bays inside the hall, alternating sides, in order down the hall", () => {
    plan.bays.forEach((b, i) => {
      expect(Math.abs(b.x) + SLAB.w / 2).toBeLessThan(HALL.half - 0.9);
      if (i > 0) {
        expect(b.side).toBe(-plan.bays[i - 1].side);
        expect(b.z).toBeLessThan(plan.bays[i - 1].z);
      }
    });
    expect(plan.aboutZ).toBeLessThan(plan.bays.at(-1)!.z);
    expect(plan.endZ).toBeLessThan(plan.aboutZ);
  });
  it("never takes the camera through a wall, a column or a slab", () => {
    for (const c of railSamples(plan.poses)) {
      expect(Math.abs(c.x)).toBeLessThan(HALL.half - 1.4);
      expect(c.z).toBeLessThan(HALL.back);
      expect(c.z).toBeGreaterThan(plan.endZ + 1);
      for (const b of plan.bays) expect(Math.hypot(c.x - b.x, c.z - b.z)).toBeGreaterThan(1.3);
    }
  });
});

describe("Glass Figure plan", () => {
  const plan = glassPlan(STOPS);
  it("has a stand and a pose per stop, a screen per project", () => {
    expect(plan.stands).toHaveLength(STOPS.length);
    expect(plan.poses).toHaveLength(STOPS.length);
    expect(plan.stands.filter((s) => s.screen)).toHaveLength(projects);
  });
  it("never takes the camera within reach of a screen, the figure's path or a monolith", () => {
    const screens = plan.stands.flatMap((s) => (s.screen ? [s.screen.pos] : []));
    for (const c of railSamples(plan.poses)) {
      for (const s of screens) expect(Math.hypot(c.x - s.x, c.z - s.z)).toBeGreaterThan(1.1);
      for (const m of plan.monoliths) expect(Math.hypot(c.x - m.x, c.z - m.z)).toBeGreaterThan(4);
    }
    // At each stop the camera stands clear of the figure.
    plan.poses.forEach((p, k) => expect(Math.hypot(p.pos.x - plan.stands[k].at.x, p.pos.z - plan.stands[k].at.z)).toBeGreaterThan(3));
  });
  it("turns each screen toward its camera", () => {
    plan.stands.forEach((s, k) => {
      if (!s.screen) return;
      const normal = new THREE.Vector3(Math.sin(s.screen.rotY), 0, Math.cos(s.screen.rotY));
      const toCam = plan.poses[k].pos.clone().sub(s.screen.pos).setY(0).normalize();
      expect(normal.dot(toCam)).toBeGreaterThan(0.99);
    });
  });
});

describe("quality tiers", () => {
  it("gets cheaper from high to low", () => {
    const { high, medium, low } = TIERS;
    expect(high.reflection).toBeGreaterThan(medium.reflection);
    expect(medium.reflection).toBeGreaterThan(low.reflection);
    expect(high.dust).toBeGreaterThan(low.dust);
    expect(high.dpr[1]).toBeGreaterThanOrEqual(medium.dpr[1]);
    expect(low.liveMini).toBe(false);
    expect(low.bloom).toBe(false);
  });
});
