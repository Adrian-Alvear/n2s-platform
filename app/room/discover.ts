/**
 * Room v4: the things a visitor can find. Each is counted once, the first
 * time it is used ("Found 3 / 8"), and remembered in localStorage. A thing
 * whose dev-panel switch is off is left out of the count.
 */
export type Act = "lamp" | "blind" | "switch" | "chair" | "record" | "drawer" | "board" | "egg" | "pendants" | "floorlamp" | "track" | "led";
export const DISCOVER: Act[] = ["lamp", "blind", "switch", "chair", "record", "drawer", "board", "egg", "pendants", "floorlamp", "track", "led"];

type Switches = {
  blind: boolean;
  roomlight: boolean;
  chair: boolean;
  music: boolean;
  drawer: boolean;
  draw: boolean;
  board: boolean;
  egg: boolean;
  objects: boolean;
  /** v5: the practical lights (they need the premium look too). */
  warm?: boolean;
  premium?: boolean;
};

/** Is this discoverable in the room, with these switches? */
export function available(a: Act, f: Switches) {
  switch (a) {
    case "lamp":
      return f.objects;
    case "blind":
      return f.blind;
    case "switch":
      return f.roomlight;
    case "chair":
      return f.chair;
    case "record":
      return f.music;
    case "drawer":
      return f.drawer;
    case "board":
      return f.draw && f.board;
    case "egg":
      return f.egg;
    case "pendants":
    case "floorlamp":
    case "track":
    case "led":
      return !!(f.warm && f.premium);
  }
}

export const FOUND_STORE = "room-v4-found";

export function readFound(raw: string | null): Set<Act> {
  try {
    const v = JSON.parse(raw ?? "[]") as unknown;
    return new Set(Array.isArray(v) ? (v.filter((x) => DISCOVER.includes(x as Act)) as Act[]) : []);
  } catch {
    return new Set();
  }
}

/** v6: what the monitor shows, by the Dev-panel switches: K15 (the
 *  default), Still, the plain browser bar, the mini site, or the v1 list. */
export type ScreenMode = "k15" | "still" | "bar" | "site" | "legacy";
export function screenMode(f: { k15?: boolean; browser: boolean; bar?: boolean; site: boolean }): ScreenMode {
  return f.k15 ? "k15" : f.browser ? "still" : f.bar ? "bar" : f.site ? "site" : "legacy";
}
