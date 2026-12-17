"use client";

import { useEffect, useState } from "react";
import { applyLayers, LAYERS, setLayer, useLayers } from "./layers";

/** Dev panel, bottom-left: one switch per v2 layer. Collapsed by default. */
export function LayerPanel() {
  const layers = useLayers();
  const [open, setOpen] = useState(false);
  useEffect(() => applyLayers(layers), [layers]);
  const on = LAYERS.filter((l) => layers[l.key]).length;

  return (
    <div className="pr-panel mo-switch fixed bottom-4 left-4 z-50 rounded-2xl px-2 py-1.5 font-mono text-[0.65rem] tracking-[0.15em] uppercase">
      {open && (
        <ul className="mb-1 flex flex-col gap-0.5 p-1" aria-label="Prototype layers">
          {LAYERS.map((l) => (
            <li key={l.key}>
              <button
                type="button"
                aria-pressed={layers[l.key]}
                onClick={() => setLayer(l.key, !layers[l.key])}
                className="mo-switch-btn flex w-full items-center gap-2 rounded-full px-2.5 py-1 text-left"
              >
                <span aria-hidden="true">{layers[l.key] ? "●" : "○"}</span>
                {l.label}
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="mo-switch-btn rounded-full px-2.5 py-1"
      >
        Layers {on}/{LAYERS.length}
      </button>
    </div>
  );
}
