"use client";

import { useEffect, useRef, useState } from "react";
import type { Rig } from "../_kit/rig";
import { LAMP_AT } from "./place";

/**
 * Sound for the Desk, off by default: a quiet night room tone, looped, and
 * the lamp's switch. Nothing is fetched until the toggle is pressed (which
 * is also the gesture browsers need before they play audio). Turning sound
 * on clicks the switch once; the lamp clicks on its own in the intro if the
 * sound is on by then. Both files are CC0, from freesound.org
 * (public/models/worlds/CREDITS.md).
 */
const TONE = "/models/worlds/sound/room-tone.mp3";
const CLICK = "/models/worlds/sound/lamp-switch.mp3";

type Audio = { ctx: AudioContext; gain: GainNode; click: AudioBuffer };

async function load(ctx: AudioContext, url: string) {
  const res = await fetch(url);
  return ctx.decodeAudioData(await res.arrayBuffer());
}

async function start(): Promise<Audio> {
  const ctx = new AudioContext();
  const gain = ctx.createGain();
  gain.gain.value = 0;
  gain.connect(ctx.destination);
  const [tone, click] = await Promise.all([load(ctx, TONE), load(ctx, CLICK)]);
  const src = ctx.createBufferSource();
  src.buffer = tone;
  src.loop = true;
  // Skip the first and last second: the recording's own fades.
  src.loopStart = 1;
  src.loopEnd = Math.max(2, tone.duration - 1);
  src.connect(gain);
  src.start(0, 1);
  return { ctx, gain, click };
}

function click(a: Audio) {
  const s = a.ctx.createBufferSource();
  s.buffer = a.click;
  const g = a.ctx.createGain();
  g.gain.value = 0.55;
  s.connect(g).connect(a.ctx.destination);
  s.start();
}

function fade(a: Audio, to: number) {
  const t = a.ctx.currentTime;
  a.gain.gain.cancelScheduledValues(t);
  a.gain.gain.setValueAtTime(a.gain.gain.value, t);
  a.gain.gain.linearRampToValueAtTime(to, t + (to > 0 ? 2.5 : 0.4));
}

export function SoundToggle({ rig }: { rig: Rig }) {
  const [on, setOn] = useState(false);
  const audio = useRef<Audio | null>(null);
  const clicked = useRef(false);

  // The lamp's own click, if the sound is on when it switches on.
  useEffect(() => {
    if (!on) return;
    let raf = 0;
    const tick = () => {
      const a = audio.current;
      if (a && !clicked.current && rig.intro >= LAMP_AT && rig.intro < LAMP_AT + 0.05) {
        clicked.current = true;
        click(a);
      }
      if (rig.intro < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [on, rig]);

  useEffect(
    () => () => {
      void audio.current?.ctx.close();
    },
    [],
  );

  const toggle = async () => {
    const next = !on;
    setOn(next);
    if (next) {
      audio.current ??= await start();
      await audio.current.ctx.resume();
      click(audio.current);
      fade(audio.current, 0.32);
    } else if (audio.current) {
      fade(audio.current, 0);
    }
  };

  return (
    <button type="button" className="wd-mono ds-sound" aria-pressed={on} onClick={() => void toggle()}>
      Sound {on ? "on" : "off"}
    </button>
  );
}
