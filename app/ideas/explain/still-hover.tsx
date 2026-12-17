"use client";

import { useState } from "react";
import { Cap } from "./frame";

export type Spot = { id: string; label: string; layer: "still" | "firefox" | "both"; title: string; text: string };

/**
 * (c) After Setosa's explainers: a mock, calm browser window. Hover, focus
 * or tap any part and the panel shows which layer does it — Still's own
 * layer or the official Firefox underneath — and how. Opacity only; no
 * motion beyond a short fade, none with reduced motion. Page and tab
 * contents are [placeholder]s: this is a diagram, not a screenshot.
 */
export function StillHover({ spots }: { spots: Spot[] }) {
  const [active, setActive] = useState<string | null>(null);
  const spot = spots.find((s) => s.id === active) ?? null;
  const on = (id: string) => ({
    onPointerEnter: () => setActive(id),
    onFocus: () => setActive(id),
    onClick: () => setActive(id),
    "data-spot": "",
    "data-on": active === id ? "" : undefined,
    "aria-pressed": active === id,
    "data-cursor-label": spots.find((s) => s.id === id)!.label,
    type: "button" as const,
  });

  return (
    <div className="grid gap-6 md:grid-cols-[3fr_2fr]">
      <div className="ideas-browser" data-dim={active ? "" : undefined} {...{ onPointerLeave: () => setActive(null) }}>
        <button {...on("window")} className="ideas-spot ideas-browser-frame" aria-label="The window itself" />
        <div className="ideas-browser-side">
          <button {...on("spaces")} className="ideas-spot ideas-pill">
            Space 1 · Ctrl+1
          </button>
          <div className="mt-3 grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="ideas-essential" />
            ))}
          </div>
          <button {...on("tabs")} className="ideas-spot mt-4 block w-full text-left">
            {["[tab]", "[tab]", "[tab]"].map((t, i) => (
              <span key={i} className="ideas-tab">
                {t}
              </span>
            ))}
          </button>
          <button {...on("settings")} className="ideas-spot ideas-pill mt-auto">
            Settings
          </button>
        </div>
        <div className="ideas-browser-main">
          <div className="flex items-center gap-2">
            <button {...on("command")} className="ideas-spot ideas-command">
              Search or enter address
            </button>
            <button {...on("shield")} className="ideas-spot ideas-pill" aria-label="Privacy">
              ◐
            </button>
            <button {...on("update")} className="ideas-spot ideas-pill" aria-label="Engine updates">
              ↻
            </button>
          </div>
          <button {...on("signin")} className="ideas-spot ideas-page">
            <span className="block font-mono text-[0.6rem] tracking-[0.2em] text-muted uppercase">[placeholder page]</span>
            <span className="mt-2 block">Sign in</span>
            <span className="ideas-field mt-3" />
            <span className="ideas-field mt-2" />
          </button>
        </div>
      </div>

      <aside className="ideas-panel flex flex-col gap-4 p-5" aria-live="polite">
        <Cap>Underneath</Cap>
        <div className="grid gap-2">
          {(
            [
              ["still", "Still — the layer: CSS and privileged JS modules"],
              ["firefox", "Firefox — the official, Mozilla-signed build"],
            ] as const
          ).map(([id, text]) => (
            <div key={id} className="ideas-layer" data-on={spot && (spot.layer === id || spot.layer === "both") ? "" : undefined}>
              {text}
            </div>
          ))}
        </div>
        {spot ? (
          <div>
            <p className="font-display text-xl">{spot.label}</p>
            <p className="mt-1 font-mono text-[0.65rem] tracking-[0.15em] text-[var(--mo-accent)] uppercase">{spot.title}</p>
            <p className="mt-3 text-sm leading-relaxed text-muted">{spot.text}</p>
          </div>
        ) : (
          <p className="text-sm text-muted">Hover, tab to or tap any part of the window.</p>
        )}
      </aside>
    </div>
  );
}
