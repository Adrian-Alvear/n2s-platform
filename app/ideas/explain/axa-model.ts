/**
 * The AXA explainer's simulation, as plain data and a step function so it
 * can be tested and stepped without a screen. ILLUSTRATIVE: task counts and
 * timings are made up; only the rules come from lib/work-data.ts —
 * the commander hands each session its work, and "if a session … tries to
 * finish without running a check, the verify gate sends it back once".
 */

export const LANES = 3;
export const TASKS = 9;

export type Phase = "spawn" | "wait" | "work" | "gate" | "back" | "pass" | "done";
export type Dot = {
  id: number;
  lane: number;
  phase: Phase;
  start: number;
  dur: number;
  bounced: boolean;
  /** Order among shipped dots, set on pass. */
  slot: number;
  /** Index of this dot's open segment in the trace. */
  seg: number;
};
export type Segment = { lane: number; task: number; start: number; end: number; rework: boolean };
export type Sim = {
  time: number;
  spawned: number;
  passed: number;
  dots: Dot[];
  queues: number[][];
  busy: (number | null)[];
  /** Sessions that skip their check (the "fail a session" toggle). */
  failing: boolean[];
  trace: Segment[];
  bounces: { lane: number; task: number; at: number }[];
  /** Last gate verdict, for the gate's label. */
  verdict: { kind: "pass" | "back"; at: number } | null;
};

const SPAWN_EVERY = 0.55;
/** A deterministic spread of work times, 1.4–2.4 s. */
export const workTime = (id: number) => 1.4 + ((id * 0.37) % 1);

export function createSim(failing = false): Sim {
  return {
    time: 0,
    spawned: 0,
    passed: 0,
    dots: [],
    queues: Array.from({ length: LANES }, () => []),
    busy: Array.from({ length: LANES }, () => null),
    failing: Array.from({ length: LANES }, (_, i) => failing && i === 1),
    trace: [],
    bounces: [],
    verdict: null,
  };
}

export const finished = (s: Sim) => s.passed === TASKS;

/** Advance the simulation by dt seconds (already scaled by speed). */
export function step(s: Sim, dt: number): Sim {
  const end = s.time + dt;
  // Small fixed sub-steps keep phase changes in order at any speed.
  while (s.time < end - 1e-9) {
    const h = Math.min(0.02, end - s.time);
    s.time += h;
    tick(s);
  }
  return s;
}

function begin(d: Dot, phase: Phase, t: number, dur: number) {
  d.phase = phase;
  d.start = t;
  d.dur = dur;
}

function tick(s: Sim) {
  const t = s.time;
  if (s.spawned < TASKS && t >= s.spawned * SPAWN_EVERY) {
    const id = s.spawned++;
    s.dots.push({ id, lane: id % LANES, phase: "spawn", start: t, dur: 0.5, bounced: false, slot: -1, seg: -1 });
  }
  for (const d of s.dots) {
    if (d.phase === "done" || d.phase === "wait" || t < d.start + d.dur) continue;
    switch (d.phase) {
      case "spawn":
        d.phase = "wait";
        s.queues[d.lane]!.push(d.id);
        break;
      case "work":
        begin(d, "gate", t, 0.3);
        break;
      case "gate": {
        s.trace[d.seg]!.end = t;
        if (s.failing[d.lane] && !d.bounced) {
          d.bounced = true;
          s.bounces.push({ lane: d.lane, task: d.id, at: t });
          s.verdict = { kind: "back", at: t };
          begin(d, "back", t, 0.5);
        } else {
          s.verdict = { kind: "pass", at: t };
          s.busy[d.lane] = null;
          d.slot = s.passed++;
          begin(d, "pass", t, 0.45);
        }
        break;
      }
      case "back":
        // Sent back once: the same session works it again, checked this time.
        begin(d, "work", t, workTime(d.id) * 0.7);
        d.seg = s.trace.push({ lane: d.lane, task: d.id, start: t, end: t, rework: true }) - 1;
        break;
      case "pass":
        d.phase = "done";
        break;
    }
  }
  // Free sessions take the next task in their queue.
  for (let l = 0; l < LANES; l++) {
    if (s.busy[l] !== null || !s.queues[l]!.length) continue;
    const id = s.queues[l]!.shift()!;
    const d = s.dots[id]!;
    s.busy[l] = id;
    begin(d, "work", t, workTime(id));
    d.seg = s.trace.push({ lane: l, task: id, start: t, end: t, rework: false }) - 1;
  }
  // Open segments grow with time, so a live trace would be right too.
  for (const d of s.dots) if (d.phase === "work" || d.phase === "gate") s.trace[d.seg]!.end = t;
}

/** Where a dot is drawn, in the 800 × 300 SVG. */
export const GEO = {
  commander: { x: 50, y: 150 },
  laneY: (l: number) => 70 + l * 80,
  queueX: 150,
  workX0: 175,
  workX1: 540,
  gateX: 600,
  stack: (slot: number) => ({ x: 680 + (slot % 3) * 26, y: 110 + Math.floor(slot / 3) * 26 }),
};

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * (3 - 2 * k);

export function position(s: Sim, d: Dot): { x: number; y: number } {
  const k = ease(Math.min(1, Math.max(0, (s.time - d.start) / d.dur)));
  const y = GEO.laneY(d.lane);
  switch (d.phase) {
    case "spawn":
      return { x: lerp(GEO.commander.x, GEO.queueX, k), y: lerp(GEO.commander.y, y, k) };
    case "wait": {
      const i = s.queues[d.lane]!.indexOf(d.id);
      return { x: GEO.queueX - 16 * Math.max(0, i), y };
    }
    case "work":
      return { x: lerp(GEO.workX0, GEO.workX1, k), y };
    case "gate":
      return { x: lerp(GEO.workX1, GEO.gateX, k), y };
    case "back":
      return { x: lerp(GEO.gateX, GEO.workX0, k), y: y - Math.sin(k * Math.PI) * 26 };
    case "pass": {
      const to = GEO.stack(d.slot);
      return { x: lerp(GEO.gateX, to.x, k), y: lerp(y, to.y, k) };
    }
    case "done":
      return GEO.stack(d.slot);
  }
}
