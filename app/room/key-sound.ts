/**
 * Room v7: the desk keyboard's sound. Four CC0 samples (public/room/
 * CREDITS.md), fetched and decoded once into AudioBuffers, played through
 * Web Audio for a low latency (an AudioBufferSourceNode starts within a
 * render quantum; <audio> elements lag and stutter). Letters alternate two
 * samples; space, Enter and Backspace have their own. Each press varies the
 * pitch and the level a little, so a run of keys never sounds like a loop.
 *
 * The AudioContext is made only by `unlockKeySound()`, called from a user
 * gesture (browsers keep it suspended otherwise); nothing loads before.
 */
type Kind = "a" | "b" | "space" | "enter";
const FILES: Record<Kind, string> = {
  a: "/room/key-a.mp3",
  b: "/room/key-b.mp3",
  space: "/room/key-space.mp3",
  enter: "/room/key-enter.mp3",
};
/** Levels per sample, so the four sit together. */
const LEVEL: Record<Kind, number> = { a: 0.55, b: 0.6, space: 0.5, enter: 0.5 };

let ctx: AudioContext | null = null;
let out: GainNode | null = null;
const buffers: Partial<Record<Kind, AudioBuffer>> = {};
let loading: Promise<void> | null = null;
let flip = false;

/** From a gesture: make (or resume) the context and load the samples. */
export function unlockKeySound() {
  if (typeof window === "undefined") return;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    ctx = new AC({ latencyHint: "interactive" });
    out = ctx.createGain();
    out.gain.value = 0.8;
    out.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  loading ??= Promise.all(
    (Object.keys(FILES) as Kind[]).map(async (k) => {
      const res = await fetch(FILES[k]);
      buffers[k] = await ctx!.decodeAudioData(await res.arrayBuffer());
    }),
  ).then(
    () => undefined,
    () => {
      loading = null; // try again on the next gesture
    },
  );
}

export function kindOf(code: string): Kind {
  if (code === "Space") return "space";
  if (code === "Enter" || code === "NumpadEnter" || code === "Backspace") return "enter";
  flip = !flip;
  return flip ? "a" : "b";
}

/** One key's sound; silent until the samples are in. */
export function playKey(code: string) {
  if (!ctx || !out || ctx.state !== "running") return;
  const kind = kindOf(code);
  const buf = buffers[kind];
  if (!buf) return;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = 0.93 + Math.random() * 0.14;
  const g = ctx.createGain();
  g.gain.value = LEVEL[kind] * (0.8 + Math.random() * 0.3);
  src.connect(g).connect(out);
  src.start();
}
