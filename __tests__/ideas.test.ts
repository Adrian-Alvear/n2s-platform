import { describe, expect, it } from "vitest";
import { FINISHES, formParams, hash32, shapeInto } from "@/app/ideas/lib/form";
import { STATIONS } from "@/app/ideas/machine/stations";
import { BEATS, END, frame, HOLD, laneAt } from "@/app/ideas/theatre/timeline";
import sitemap from "@/app/sitemap";

describe("ideas · text → form", () => {
  it("is deterministic and ignores case and spacing", () => {
    expect(formParams("Invoices  are late")).toEqual(formParams("invoices are late"));
    expect(hash32("a")).toBe(hash32("a"));
  });

  it("gives different problems different objects", () => {
    expect(formParams("invoices are late")).not.toEqual(formParams("onboarding is slow"));
  });

  it("keeps every parameter in range and picks a kit finish", () => {
    for (const text of ["", "x", "our spreadsheets don't scale", "a".repeat(140)]) {
      const p = formParams(text);
      expect(p.blend).toBeGreaterThanOrEqual(0);
      expect(p.blend).toBeLessThan(1);
      expect(Math.abs(p.twist)).toBeLessThanOrEqual(1.8);
      expect(p.stretch).toBeGreaterThan(0.7);
      expect(FINISHES.map((f) => f.id)).toContain(p.finish);
    }
  });

  it("fits the form inside the radius", () => {
    const dirs = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1, -0.577, 0.577, 0.577]);
    const out = shapeInto(new Float32Array(dirs.length), dirs, formParams("test"), 1.4);
    let max = 0;
    for (let i = 0; i < out.length; i += 3) max = Math.max(max, Math.hypot(out[i]!, out[i + 1]!, out[i + 2]!));
    expect(max).toBeCloseTo(1.4, 5);
  });
});

describe("ideas · machine", () => {
  it("has the five stations in order", () => {
    expect(STATIONS.map((s) => s.name)).toEqual(["Conversation", "Split into tasks", "Build", "Verify", "Ship"]);
  });
});

describe("ideas · theatre timeline", () => {
  it("sends exactly one lane back, once, and passes all three", () => {
    const seen = [0, 1, 2].map(() => new Set<string>());
    for (let t = 0; t <= END; t += 0.05) [0, 1, 2].forEach((i) => seen[i]!.add(laneAt(i, t).state));
    expect(seen.filter((s) => s.has("sent back"))).toHaveLength(1);
    seen.forEach((s) => expect(s.has("passed")).toBe(true));
  });

  it("only reaches the shipped beat after a yes", () => {
    expect(frame(END, "yes").beat).toBe(BEATS.length - 1);
    expect(frame(END, "no").beat).toBe(4);
    expect(frame(END, null).beat).toBe(4);
    expect(frame(END, null).outcome.o).toBe(0);
    expect(frame(HOLD, null).decision.o).toBeCloseTo(1);
  });
});

describe("ideas · not public", () => {
  it("keeps /ideas out of the sitemap", () => {
    expect(sitemap().some((e) => e.url.includes("/ideas"))).toBe(false);
  });
});
