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
      // v5 keeps the facet normals, for the per-pixel practical lights.
      expect((geo.attributes.normal!.array as Float32Array).every(Number.isFinite)).toBe(true);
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

describe("/room v3", () => {
  it("bakes a project object for every public project, with detail codes, in both looks", async () => {
    const { PROJECTS } = await import("@/app/motion/projects");
    const { THING_SLUGS } = await import("@/app/room/room-geometry");
    const slugs = PROJECTS.map((p) => p.slug);
    expect([...THING_SLUGS].sort()).toEqual([...slugs].sort());
    for (const premium of [false, true]) {
      const g = buildRoom(slugs.length, { premium }, slugs);
      expect(g.things.map((t) => t.slug)).toEqual(slugs);
      for (const geo of [g.room, g.whiteboard, ...g.things.map((t) => t.geometry)]) {
        for (const k of ["aL1", "aL2", "aTex"]) {
          expect((geo.attributes[k]!.array as Float32Array).every(Number.isFinite)).toBe(true);
        }
      }
      // Wood and plaster are marked for detail.
      expect((g.room.attributes.aTex!.array as Float32Array).some((v) => v > 0)).toBe(true);
    }
  });

  it("drops the floor plant in the premium look and darkens contact points", () => {
    const v2 = buildRoom(7, { premium: false });
    const v3 = buildRoom(7, { premium: true });
    expect(v3.room.attributes.position!.count).toBeLessThan(v2.room.attributes.position!.count);
    const up = new THREE.Vector3(0, 1, 0);
    // Desk top right beside the keyboard vs. an open patch of desk.
    const byKeyboard = channels(new THREE.Vector3(0.05, 0.751, -1.44), up, { premium: true }).ao;
    const open = channels(new THREE.Vector3(0.05, 0.751, -1.38), up, { premium: true }).ao;
    expect(byKeyboard).toBeLessThan(open);
  });

  it("writes only real site copy on the whiteboard", async () => {
    const { SERVICES } = await import("@/lib/site");
    const { WORK } = await import("@/lib/work-data");
    const { boardLines } = await import("@/app/room/unlock");
    const board = boardLines((await import("@/app/room/whiteboard.json")).default);
    const real = new Set([...SERVICES.map((s) => s.title), ...WORK.map((w) => w.title)]);
    expect(board.items.length).toBeGreaterThan(0);
    for (const item of board.items) expect(real.has(item)).toBe(true);
  });

  it("unlocks on 'studio' and the Konami code, and nothing else", async () => {
    const { unlockMatcher } = await import("@/app/room/unlock");
    const feed = (keys: string[]) => {
      const m = unlockMatcher();
      return keys.map(m).some(Boolean);
    };
    expect(feed([..."studio"])).toBe(true);
    expect(feed([..."STUDIO"])).toBe(true);
    expect(feed(["ArrowUp", "ArrowUp", "ArrowDown", "ArrowDown", "ArrowLeft", "ArrowRight", "ArrowLeft", "ArrowRight", "b", "a"])).toBe(true);
    expect(feed([..."studi", "x", "o"])).toBe(false);
  });

  it("walks the monitor's site: home, the projects, About, Contact", async () => {
    const { pageOrder } = await import("@/app/room/screen-site");
    expect(pageOrder([{ slug: "a" }, { slug: "b" }])).toEqual(["home", "a", "b", "about", "contact"]);
  });

  it("runs the entrance dark → lamp → room, and knows night from day", async () => {
    const { fadeIntro, INTRO_SECONDS, lampIntro } = await import("@/app/room/intro");
    const { nightAt } = await import("@/app/room/room-material");
    expect(lampIntro(0.2)).toBe(0);
    expect(lampIntro(1.2)).toBe(1);
    expect(fadeIntro(0)).toBeLessThan(0.1);
    expect(fadeIntro(INTRO_SECONDS)).toBe(1);
    expect(nightAt(23)).toBe(1);
    expect(nightAt(12)).toBe(0);
    expect(nightAt(19)).toBeGreaterThan(0);
  });
});

describe("/room v4", () => {
  it("puts the night table's objects on its top, and books on the shelf", async () => {
    const { NIGHT_TABLE } = await import("@/app/room/room-geometry");
    const { PROJECTS } = await import("@/app/motion/projects");
    const slugs = PROJECTS.map((p) => p.slug);
    const g = buildRoom(slugs.length, { premium: true }, slugs);
    expect(g.books).toHaveLength(slugs.length);
    for (const t of g.things.filter((x) => x.slug !== "axa")) {
      expect(Math.abs(t.spot.x - NIGHT_TABLE.x)).toBeLessThan(NIGHT_TABLE.w / 2);
      expect(Math.abs(t.spot.z - NIGHT_TABLE.z)).toBeLessThan(NIGHT_TABLE.d / 2);
      expect(t.spot.y).toBeGreaterThan(NIGHT_TABLE.top);
    }
    for (const geo of [g.chair, g.blind, g.drawer, g.lightSwitch, g.record, g.platter]) {
      expect((geo.attributes.aSide!.array as Float32Array).every(Number.isFinite)).toBe(true);
    }
  });

  it("lights the night table with its own light", () => {
    const up = new THREE.Vector3(0, 1, 0);
    const onTable = channels(new THREE.Vector3(1.25, 0.651, -1.66), up, { premium: true }).side;
    const onDesk = channels(new THREE.Vector3(-0.4, 0.751, -1.6), up, { premium: true }).side;
    expect(onTable).toBeGreaterThan(onDesk * 5);
  });

  it("never lets the screen's browser load /room or /hub", async () => {
    const { safePath } = await import("@/app/room/screen-browser");
    expect(safePath("/room")).toBe("/");
    expect(safePath("/room/x")).toBe("/");
    expect(safePath("/hub?x=1")).toBe("/");
    expect(safePath("/work/still")).toBe("/work/still");
    expect(safePath("/roomy")).toBe("/roomy");
  });

  it("counts finds only for things that are switched on", async () => {
    const { available, DISCOVER, readFound } = await import("@/app/room/discover");
    const all = { blind: true, roomlight: true, chair: true, music: true, drawer: true, draw: true, board: true, egg: true, objects: true };
    expect(DISCOVER.filter((a) => available(a, all))).toHaveLength(8);
    expect(DISCOVER.filter((a) => available(a, { ...all, music: false, board: false }))).toHaveLength(6);
    expect([...readFound('["lamp","nope","egg"]')]).toEqual(["lamp", "egg"]);
    expect(readFound("{bad").size).toBe(0);
  });

  it("credits every asset the room ships", () => {
    const credits = readFileSync("public/room/CREDITS.md", "utf8");
    for (const f of ["oak.webp", "plaster.webp", "night-piano.mp3"]) expect(credits).toContain(f);
  });
});

describe("/room v5", () => {
  it("builds the practical lights only in the warm look, with finite channels", () => {
    const cold = buildRoom(7, { premium: true });
    expect(cold.practical).toBeNull();
    const g = buildRoom(7, { premium: true, warm: true });
    for (const geo of Object.values(g.practical!)) {
      expect(geo.attributes.position!.count).toBeGreaterThan(0);
      expect((geo.attributes.normal!.array as Float32Array).every(Number.isFinite)).toBe(true);
    }
  });

  it("hangs the pendants and the track below the ceiling, the floor lamp left of the window", async () => {
    const { CEILING, PENDANTS, TRACK_SPOTS, FLOOR_LAMP, NIGHT_TABLE, LEFT, WINDOW } = await import("@/app/room/room-geometry");
    for (const p of PENDANTS) {
      expect(p.y).toBeLessThan(CEILING - 0.6);
      expect(p.y).toBeGreaterThan(NIGHT_TABLE.top + 0.5);
    }
    for (const t of TRACK_SPOTS) expect(t.at.y).toBeLessThan(CEILING);
    expect(FLOOR_LAMP.x - LEFT).toBeLessThan(0.4);
    // The dome stands clear of the window's near edge (and its frame).
    expect(FLOOR_LAMP.z - FLOOR_LAMP.r).toBeGreaterThan(WINDOW.z + WINDOW.w / 2 + 0.06);
  });

  it("keeps the chair below the monitor's bottom edge (no headrest)", async () => {
    const { buildRoom, SCREEN } = await import("@/app/room/room-geometry");
    const g = buildRoom(7, { premium: true, warm: true });
    g.chair.computeBoundingBox();
    expect(g.chair.boundingBox!.max.y).toBeLessThan(SCREEN.center.y - SCREEN.height / 2 + 0.1);
  });

  it("counts the new lights as finds only when they are on", async () => {
    const { available, DISCOVER } = await import("@/app/room/discover");
    const all = { blind: true, roomlight: true, chair: true, music: true, drawer: true, draw: true, board: true, egg: true, objects: true };
    expect(DISCOVER.filter((a) => available(a, { ...all, warm: true, premium: true }))).toHaveLength(12);
    expect(DISCOVER.filter((a) => available(a, { ...all, warm: true, premium: false }))).toHaveLength(8);
  });

  it("gives Still's sidebar a tab for every page of the site, and reads the address", async () => {
    const { siteTabs, resolveAddress } = await import("@/app/room/screen-browser");
    const { PROJECTS } = await import("@/app/motion/projects");
    const tabs = siteTabs(PROJECTS);
    expect(tabs.map((t) => t.path)).toEqual(["/", "/about", "/contact", "/work", ...PROJECTS.map((p) => `/work/${p.slug}`)]);
    expect(resolveAddress("n2s/about", tabs)).toBe("/about");
    expect(resolveAddress("", tabs)).toBe("/");
    expect(resolveAddress(PROJECTS[0]!.title.toLowerCase(), tabs)).toBe(`/work/${PROJECTS[0]!.slug}`);
    expect(resolveAddress("/room", tabs)).toBe("/");
    expect(resolveAddress("studio", tabs)).toBe("/studio");
  });
});

describe("/room v7: the desk", () => {
  it("lays out a 65 % keyboard: five rows, 16 units each, on its case", async () => {
    const { keyLayout } = await import("@/app/room/desk-keyboard");
    const { KEYBOARD } = await import("@/app/room/room-geometry");
    const keys = keyLayout();
    expect(new Set(keys.map((k) => k.code)).size).toBe(keys.length);
    const rows = new Map<number, number>();
    for (const k of keys) rows.set(k.z, (rows.get(k.z) ?? 0) + k.w);
    expect([...rows.values()]).toEqual([16, 16, 16, 16, 16]);
    for (const code of ["Escape", "Enter", "Space", "Backspace", "ArrowLeft", "ArrowRight", "KeyA"])
      expect(keys.some((k) => k.code === code)).toBe(true);
    for (const k of keys) expect(Math.abs(k.x - KEYBOARD.x) + (k.w * KEYBOARD.unit) / 2).toBeLessThan(0.169);
  });

  it("frames the close-up as a monitor on a desk: the screen and the keyboard both in view", async () => {
    const { closePose } = await import("@/app/room/close-pose");
    const { KEYBOARD } = await import("@/app/room/room-geometry");
    for (const aspect of [1.6, 1.78, 390 / 844]) {
      const pos = new THREE.Vector3();
      const target = new THREE.Vector3();
      closePose(aspect, pos, target);
      const cam = new THREE.PerspectiveCamera(36, aspect, 0.03, 30);
      cam.position.copy(pos);
      cam.lookAt(target);
      cam.updateMatrixWorld();
      const p = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).project(cam);
      const c = SCREEN.center;
      const tl = p(c.x - SCREEN.width / 2, c.y + SCREEN.height / 2, c.z);
      const br = p(c.x + SCREEN.width / 2, c.y - SCREEN.height / 2, c.z);
      const width = (br.x - tl.x) / 2;
      expect(width).toBeGreaterThan(aspect < 1 ? 0.9 : 0.55);
      expect(width).toBeLessThan(aspect < 1 ? 0.97 : 0.8); // not edge to edge
      expect(tl.y).toBeLessThan(0.95);
      expect(p(KEYBOARD.x, KEYBOARD.y, KEYBOARD.z).y).toBeGreaterThan(-1);
    }
  });

  it("credits every key sound as CC0", () => {
    const credits = readFileSync("public/room/CREDITS.md", "utf8");
    for (const f of ["key-a.mp3", "key-b.mp3", "key-space.mp3", "key-enter.mp3"]) {
      const row = credits.split("\n").find((l) => l.includes(`\`${f}\``));
      expect(row).toMatch(/CC0/);
    }
  });
});

describe("/room v8: hover labels and standing lamps", () => {
  it("places the hover label inside the view and never over the item", async () => {
    const { placeTip } = await import("@/app/room/hover-tip");
    const W = 1440;
    const H = 900;
    const cases = [
      { left: 600, top: 400, right: 700, bottom: 500 }, // middle: above
      { left: 600, top: 5, right: 700, bottom: 120 }, // at the top: below
      { left: 1380, top: 600, right: 1500, bottom: 700 }, // off the right edge (the drawer)
      { left: -40, top: 300, right: 60, bottom: 360 }, // off the left edge
      { left: 300, top: 0, right: 420, bottom: 900 }, // floor to ceiling: beside
    ];
    for (const r of cases) {
      const w = 220;
      const h = 30;
      const p = placeTip(r, w, h, W, H);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x + w).toBeLessThanOrEqual(W);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y + h).toBeLessThanOrEqual(H - 70);
      const overlaps = p.x < r.right && p.x + w > r.left && p.y < r.bottom && p.y + h > r.top;
      expect(overlaps).toBe(false);
    }
  });

  it("builds all three standing lamps left of the window, clear of the walls", async () => {
    const { buildRoom, floorLampRig, FLOOR_LAMP_KINDS, LEFT, WINDOW, CEILING } = await import("@/app/room/room-geometry");
    for (const kind of FLOOR_LAMP_KINDS) {
      const g = buildRoom(7, { premium: true, warm: true }, [], kind);
      const lamp = g.practical!.floorLamp;
      lamp.computeBoundingBox();
      const b = lamp.boundingBox!;
      expect(b.min.x).toBeGreaterThan(LEFT);
      expect(b.max.y).toBeLessThanOrEqual(CEILING + 1e-3);
      expect(b.min.z).toBeGreaterThan(WINDOW.z + WINDOW.w / 2 + 0.06);
      expect(floorLampRig(kind).bulb.y).toBeGreaterThan(1);
    }
  });
});

describe("/room v9: light tones, slats, plants, planks", () => {
  it("leaves the room as designed at Warm and keeps brightness at every tone", async () => {
    const { toneTint, toneColor, TONE } = await import("@/app/room/light-tones");
    const w = toneTint(TONE.warm);
    for (const c of w) expect(c).toBeCloseTo(1, 6);
    const lum = (c: number[]) => 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
    const warm = toneColor(TONE.warm);
    for (let t = 0; t <= 1; t += 0.05) {
      const tint = toneTint(t);
      const lit = [warm[0] * tint[0], warm[1] * tint[1], warm[2] * tint[2]];
      expect(lum(lit)).toBeCloseTo(lum(warm), 5);
      for (const c of tint) expect(Number.isFinite(c) && c > 0).toBe(true);
    }
  });

  it("names tones in Kelvin on the white part and by colour elsewhere", async () => {
    const { toneLabel, TONE } = await import("@/app/room/light-tones");
    expect(toneLabel(TONE.warm)).toBe("2700 K");
    expect(toneLabel(TONE.candle)).toBe("2200 K");
    expect(toneLabel(TONE.neutral)).toBe("3500 K");
    expect(toneLabel(TONE.night)).toBe("Blue");
    expect(toneLabel(TONE.dusk)).toBe("Dusk");
  });

  it("has the five presets, Warm first, each recognised from its tones", async () => {
    const { PRESETS, presetOf, DEFAULT_LIGHTS } = await import("@/app/room/light-tones");
    expect(PRESETS.map((p) => p.label)).toEqual(["Warm", "Candle", "Neutral", "Dusk", "Night"]);
    for (const p of PRESETS) expect(presetOf(p.tones)).toBe(p.name);
    expect(presetOf(DEFAULT_LIGHTS.tones)).toBe("warm");
    expect(presetOf({ ...DEFAULT_LIGHTS.tones, led: 0.1 })).toBe("custom");
  });

  it("reads a stored choice field by field; anything bad is the default", async () => {
    const { readLights, DEFAULT_LIGHTS } = await import("@/app/room/light-tones");
    expect(readLights(null)).toEqual(DEFAULT_LIGHTS);
    expect(readLights("not json")).toEqual(DEFAULT_LIGHTS);
    const r = readLights(JSON.stringify({ tones: { desk: 0.2, led: 7, pend: "x" }, on: { track: false, floor: "no" } }));
    expect(r.tones.desk).toBe(0.2);
    expect(r.tones.led).toBe(DEFAULT_LIGHTS.tones.led);
    expect(r.tones.pend).toBe(DEFAULT_LIGHTS.tones.pend);
    expect(r.on.track).toBe(false);
    expect(r.on.floor).toBe(true);
  });

  it("adds the slats, plants and planks to the room mesh only when switched on", async () => {
    const { buildRoom, NO_DECOR, SLATS, WINDOW, LEFT, CEILING } = await import("@/app/room/room-geometry");
    const look = { premium: true, warm: true };
    const off = buildRoom(7, look, [], "arc", NO_DECOR).room;
    const on = buildRoom(7, look, [], "arc", { slats: true, plants: true, planks: true }).room;
    const codes = (g: typeof on) => new Set(Array.from(g.attributes.aTex!.array as Float32Array, (v) => Math.floor(v / 3 + 0.01)));
    expect(codes(off).has(4) || codes(off).has(5)).toBe(false);
    expect(codes(on).has(4)).toBe(true);
    expect(codes(on).has(5)).toBe(true);
    // Cheap: one mesh, a bounded number of vertices more.
    const added = on.attributes.position!.count - off.attributes.position!.count;
    expect(added).toBeGreaterThan(0);
    expect(added).toBeLessThan(60000);
    const pos = on.attributes.position!.array as Float32Array;
    const tex = on.attributes.aTex!.array as Float32Array;
    const { z: wz, y: wy, w: ww, h: wh } = WINDOW;
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
      expect(Number.isFinite(x + y + z)).toBe(true);
      // (The wall planes run on above the ceiling; nothing else does.)
      if (x > LEFT + 0.001 && z > -2.099) expect(y).toBeLessThanOrEqual(CEILING + 0.01);
      // Everything in the room (not the shell's oversized planes) stays in front of the left wall.
      if (y > 0.002 && y < CEILING - 0.002 && z > -2.09) expect(x).toBeGreaterThanOrEqual(LEFT - 0.01);
      // No slat crosses the window opening.
      if (Math.floor(tex[i / 3]! / 3 + 0.01) === 4) {
        const inside = Math.abs(z - wz) < ww / 2 - 0.01 && Math.abs(y - wy) < wh / 2 - 0.01;
        expect(inside).toBe(false);
        expect(z).toBeGreaterThanOrEqual(SLATS.z0 - 1e-6);
      }
    }
    // The low look (no warm practicals) is unchanged by the switches.
    const plain = { premium: true, warm: false };
    expect(buildRoom(7, plain, [], "arc", { slats: true, plants: true, planks: true }).room.attributes.position!.count).toBe(
      buildRoom(7, plain, [], "arc", NO_DECOR).room.attributes.position!.count,
    );
  });

  it("keeps three.js out of the page's first bundle", () => {
    const read = (f: string) => readFileSync(`${process.cwd()}/app/room/${f}`, "utf8");
    for (const f of ["room-entry.tsx", "lights-panel.tsx", "light-tones.ts", "room-options.ts", "hover-tip.tsx"]) {
      const src = read(f);
      expect(src).not.toMatch(/from "three"/);
      // Only types may come from the 3D modules.
      expect(src).not.toMatch(/^import \{[^}]*\} from "\.\/(room-geometry|room-material|room-scene|desk-keyboard)"/m);
    }
  });
});

describe("/room v10: the room is built in slices", () => {
  const look = { premium: true, warm: true };
  const decor = { slats: true, plants: true, planks: true };
  const slugs = ["axa", "still", "keycaps"];

  it("builds exactly what the one-shot build does", async () => {
    const { buildRoom, buildRoomAsync } = await import("@/app/room/room-geometry");
    const once = buildRoom(7, look, slugs, "arc", decor);
    const sliced = await buildRoomAsync(new AbortController().signal, 7, look, slugs, "arc", decor);
    const pairs = [
      [once.room, sliced.room],
      [once.chair, sliced.chair],
      [once.figure, sliced.figure],
      [once.practical!.floorLamp, sliced.practical!.floorLamp],
      ...once.books.map((b, i) => [b.geometry, sliced.books[i]!.geometry]),
      ...once.things.map((t, i) => [t.geometry, sliced.things[i]!.geometry]),
    ] as const;
    for (const [a, b] of pairs) {
      for (const k of ["position", "normal", "albedo", "aL1", "aL2", "aId", "aTex", "aSide"]) {
        expect(Array.from(b.attributes[k]!.array as Float32Array)).toEqual(Array.from(a.attributes[k]!.array as Float32Array));
      }
    }
    expect(sliced.things.map((t) => t.slug)).toEqual(once.things.map((t) => t.slug));
  });

  it("stops an aborted build and never resolves it", async () => {
    const { buildRoomAsync } = await import("@/app/room/room-geometry");
    const ctl = new AbortController();
    const p = buildRoomAsync(ctl.signal, 7, look, slugs, "arc", decor);
    ctl.abort();
    const r = await Promise.race([p.then(() => "resolved"), new Promise((ok) => setTimeout(() => ok("stopped"), 1500))]);
    expect(r).toBe("stopped");
  });
});
