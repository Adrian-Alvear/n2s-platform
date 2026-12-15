"use client";

import { useEffect, useRef } from "react";
import { LIGHT_NAMES, PRESETS, presetOf, TONE_GRADIENT, toneCss, toneLabel, type LightKey, type PresetName, type Tones } from "./light-tones";

/**
 * v9: the Lights panel. A pill in the HUD opens it: presets, one tone
 * slider for every light, and a row per light (on/off and its own tone).
 * Native radios, checkboxes and ranges, so the keyboard works it as any
 * form: Tab between controls, arrows within, Esc closes (room-entry).
 */
export function LightsPanel({
  keys,
  tones,
  on,
  onTones,
  onToggle,
  onClose,
}: {
  /** The lights this room has (the practicals only with the warm look). */
  keys: readonly LightKey[];
  tones: Tones;
  on: Record<LightKey, boolean>;
  onTones: (t: Tones) => void;
  onToggle: (k: LightKey) => void;
  onClose: () => void;
}) {
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    first.current?.focus({ preventScroll: true });
  }, []);
  const preset = presetOf(tones);
  const mean = keys.reduce((s, k) => s + tones[k], 0) / Math.max(1, keys.length);
  const pick = (name: PresetName) => onTones({ ...PRESETS.find((p) => p.name === name)!.tones });
  const setAll = (t: number) => onTones({ ...tones, ...Object.fromEntries(keys.map((k) => [k, t])) });
  const pct = (t: number) => Math.round(t * 100);
  const style = { "--rl-gradient": TONE_GRADIENT } as React.CSSProperties;

  return (
    <div className="room-lights" role="dialog" aria-label="Lights" id="room-lights" style={style}>
      <div className="rl-head">
        <p className="rl-title">Lights</p>
        <button type="button" className="rl-close" onClick={onClose}>
          Close <kbd>Esc</kbd>
        </button>
      </div>

      <fieldset className="rl-presets">
        <legend className="sr-only">Preset</legend>
        {PRESETS.map((p, i) => (
          <label key={p.name} className="rl-chip" data-on={preset === p.name ? "" : undefined}>
            <input ref={i === 0 ? first : undefined} type="radio" name="room-light-preset" checked={preset === p.name} onChange={() => pick(p.name)} />
            <span className="rl-sw" style={{ background: toneCss(p.tones.pend) }} aria-hidden="true" />
            {p.label}
          </label>
        ))}
      </fieldset>

      <label className="rl-tone">
        <span className="rl-label">
          All lights <span className="rl-val">{preset === "custom" ? "Custom" : toneLabel(mean)}</span>
        </span>
        <input
          type="range"
          className="rl-range"
          min={0}
          max={100}
          step={1}
          value={pct(mean)}
          aria-valuetext={toneLabel(mean)}
          onChange={(e) => setAll(Number(e.target.value) / 100)}
        />
      </label>

      <ul className="rl-rows">
        {keys.map((k) => (
          <li key={k} className="rl-row" data-off={on[k] ? undefined : ""}>
            <label className="rl-switch">
              <input type="checkbox" role="switch" checked={on[k]} onChange={() => onToggle(k)} />
              <span className="rl-dot" style={{ background: toneCss(tones[k]) }} aria-hidden="true" />
              {LIGHT_NAMES[k]}
            </label>
            <input
              type="range"
              className="rl-range rl-range-small"
              min={0}
              max={100}
              step={1}
              value={pct(tones[k])}
              aria-label={`${LIGHT_NAMES[k]} tone`}
              aria-valuetext={toneLabel(tones[k])}
              onChange={(e) => onTones({ ...tones, [k]: Number(e.target.value) / 100 })}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
