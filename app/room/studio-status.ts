/**
 * Live studio — the data adapter behind the little workers on the shelf.
 *
 * The room only ever sees COUNTS: how many AXA agents are working, waiting
 * on a person, or done. No session names, no projects, no text. Today the
 * source is a local sample file (studio-status.sample.json), labelled
 * "sample data" on screen. Later, NEXT_PUBLIC_ROOM_STATUS_URL can point at
 * a public-safe, aggregated endpoint on the hub that answers:
 *
 *   { "asOf": "<ISO time>", "agents": { "working": 3, "waiting": 1, "done": 12 } }
 *
 * parseStudioStatus() keeps those three integers and the time, and drops
 * everything else, so even a careless endpoint cannot leak more than counts
 * into the page.
 */
export type StudioCounts = { working: number; waiting: number; done: number };
export type StudioStatus = { source: "sample" | "hub"; asOf: string | null; counts: StudioCounts };

const MAX = 999;
const count = (v: unknown) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(MAX, Math.max(0, Math.floor(v))) : 0;

export function parseStudioStatus(raw: unknown, source: StudioStatus["source"]): StudioStatus | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { asOf?: unknown; agents?: unknown };
  if (!r.agents || typeof r.agents !== "object") return null;
  const a = r.agents as Record<string, unknown>;
  const asOf = typeof r.asOf === "string" && !Number.isNaN(Date.parse(r.asOf)) ? r.asOf : null;
  return { source, asOf, counts: { working: count(a.working), waiting: count(a.waiting), done: count(a.done) } };
}

export async function loadStudioStatus(
  endpoint = process.env.NEXT_PUBLIC_ROOM_STATUS_URL,
): Promise<StudioStatus | null> {
  if (endpoint) {
    try {
      const res = await fetch(endpoint, { credentials: "omit", cache: "no-store" });
      if (res.ok) return parseStudioStatus(await res.json(), "hub");
    } catch {
      /* fall through to the sample */
    }
  }
  const sample = (await import("./studio-status.sample.json")).default;
  return parseStudioStatus(sample, "sample");
}

/** Shelf slots: working first, then waiting, then done, at most `slots`. */
export type SlotState = "working" | "waiting" | "done";
export function slotStates(c: StudioCounts, slots: number): SlotState[] {
  const out: SlotState[] = [];
  for (const [state, n] of [
    ["working", c.working],
    ["waiting", c.waiting],
    ["done", c.done],
  ] as const) {
    for (let i = 0; i < n && out.length < slots; i++) out.push(state);
  }
  return out;
}
