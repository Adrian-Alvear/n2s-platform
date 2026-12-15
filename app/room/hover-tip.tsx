"use client";

import { useLayoutEffect, useRef, useState } from "react";

/**
 * Room v8: the one hover label, for every item in the room (books, the
 * night-table objects, the drawer, the lamps, the chair, the blind, the
 * record…). A calm pill of dark glass with light text, placed beside the
 * item's on-screen bounds, never on them: above it if there is room, else
 * below, else to the side with more room; always clamped inside the view
 * (clear of the bottom bar), with a hairline from the pill to the item.
 * Plain text, no blend mode, no effects: always fully readable.
 */
export type HoverTip = {
  text: string;
  /** The item's bounds on screen (CSS px). */
  rect: { left: number; top: number; right: number; bottom: number };
};
type Rect = HoverTip["rect"];
export type Place = { x: number; y: number; side: "above" | "below" | "left" | "right"; line: { x: number; y: number; w: number; h: number } };

const GAP = 14;
const MARGIN = 12;
/** The room's bottom bar (Leave, Tour, …) and top corner (Dev). */
const BOTTOM = 76;
const TOP = 12;

/** Where the pill goes, for a pill of size w×h beside `r` in a W×H view. */
export function placeTip(r: Rect, w: number, h: number, W: number, H: number): Place {
  // The item as seen: clipped to the view.
  const left = Math.max(0, r.left);
  const right = Math.min(W, r.right);
  const top = Math.max(0, r.top);
  const bottom = Math.min(H, r.bottom);
  const cx = Math.min(Math.max((left + right) / 2, MARGIN + 8), W - MARGIN - 8);
  const cy = Math.min(Math.max((top + bottom) / 2, TOP + h / 2), H - BOTTOM - h / 2);
  const clampX = (x: number) => Math.min(Math.max(x, MARGIN), W - w - MARGIN);
  const clampY = (y: number) => Math.min(Math.max(y, TOP), H - BOTTOM - h);
  if (top - GAP - h >= TOP) {
    const y = top - GAP - h;
    return { x: clampX(cx - w / 2), y, side: "above", line: { x: cx, y: y + h, w: 1, h: top - (y + h) - 2 } };
  }
  if (bottom + GAP + h <= H - BOTTOM) {
    const y = bottom + GAP;
    return { x: clampX(cx - w / 2), y, side: "below", line: { x: cx, y: bottom + 2, w: 1, h: y - bottom - 2 } };
  }
  // A tall item: beside it, on the side with more room.
  const y = clampY(cy - h / 2);
  if (W - right >= left) {
    const x = Math.min(right + GAP, W - w - MARGIN);
    return { x, y, side: "right", line: { x: right + 2, y: y + h / 2, w: Math.max(0, x - right - 2), h: 1 } };
  }
  const x = Math.max(left - GAP - w, MARGIN);
  return { x, y, side: "left", line: { x: x + w, y: y + h / 2, w: Math.max(0, left - 2 - (x + w)), h: 1 } };
}

export function HoverLabel({ tip }: { tip: HoverTip | null }) {
  const pill = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<HoverTip | null>(tip);
  // Keep the last tip while fading out, so the text never blanks mid-fade.
  if (tip && tip !== shown) setShown(tip);
  const [place, setPlace] = useState<Place | null>(null);
  useLayoutEffect(() => {
    const el = pill.current;
    if (!el || !shown) return;
    const { width, height } = el.getBoundingClientRect();
    setPlace(placeTip(shown.rect, width, height, innerWidth, innerHeight));
  }, [shown]);
  const on = !!tip && !!place;
  return (
    <div className="room-tip-layer" aria-hidden="true" data-on={on ? "" : undefined}>
      <span
        ref={pill}
        className="room-tip"
        data-side={place?.side}
        style={{ transform: place ? `translate3d(${place.x}px, ${place.y}px, 0)` : "translate3d(-9999px, 0, 0)" }}
      >
        {shown?.text}
      </span>
      {place && place.line.w > 0 && place.line.h > 0 && (
        <span
          className="room-tip-line"
          style={{ transform: `translate3d(${place.line.x}px, ${place.line.y}px, 0)`, width: place.line.w, height: place.line.h }}
        />
      )}
    </div>
  );
}
