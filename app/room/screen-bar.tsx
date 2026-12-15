"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";

/**
 * The browser bar (room v4, a Dev-panel option since v6): the REAL N2S site, its own routes in a
 * same-origin iframe, under a slim browser bar (back, forward, reload, the
 * path, stand up). Real scrolling, real links, real hover states; laid out
 * at the screen's own pixel size, so the page is set at full resolution.
 *
 * Inside the frame:
 *  - /room never loads (no room inside the room): a link or a jump there is
 *    sent to the home page instead; /hub likewise (it is private).
 *  - Links that leave the site (GitHub, LinkedIn) open in a new tab, since
 *    most sites refuse to be framed; mailto: links work as usual.
 *  - Esc steps back out to the room, even while focus is in the page.
 */
import type { BrowserHandle } from "./screen-browser";

/** Paths the frame may show. Exported for tests. */
function safePath(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return /^\/(room|hub)(\/|$|\?|#)/.test(p) ? "/" : p;
}

/** The address as shown in the bar: the host's name, then the path. */
const shownPath = (path: string) => (path === "/" ? "" : path);

type Props = {
  start: string;
  onPath?: (path: string) => void;
  onEscape: () => void;
  onStandUp: () => void;
  ref?: Ref<BrowserHandle>;
};

export function ScreenBar({ start, onPath, onEscape, onStandUp, ref }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [path, setPath] = useState(safePath(start));
  const [loading, setLoading] = useState(true);
  const [first] = useState(() => safePath(start));
  const cb = useRef({ onPath, onEscape });
  useEffect(() => {
    cb.current = { onPath, onEscape };
  });

  useImperativeHandle(
    ref,
    () => ({
      go: (p: string) => {
        const w = frame.current?.contentWindow;
        if (!w) return;
        const next = safePath(p);
        if (w.location.pathname + w.location.search !== next) {
          setLoading(true);
          w.location.assign(next);
        }
      },
    }),
    [],
  );

  // Follow the frame: its path (client-side navigations fire no load event,
  // so the path is read a few times a second), and hook each new document.
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    const read = () => {
      const w = f.contentWindow;
      if (!w) return;
      let p: string;
      try {
        p = w.location.pathname + w.location.search;
      } catch {
        return;
      }
      if (/^\/(room|hub)(\/|$)/.test(w.location.pathname)) {
        w.location.replace("/");
        return;
      }
      setPath((old) => {
        if (old !== p) cb.current.onPath?.(p);
        return p;
      });
    };
    const hook = () => {
      setLoading(false);
      const w = f.contentWindow;
      const d = f.contentDocument;
      if (!w || !d) return;
      read();
      if ((d as Document & { __roomHooked?: boolean }).__roomHooked) return;
      (d as Document & { __roomHooked?: boolean }).__roomHooked = true;
      d.addEventListener("keydown", (e) => {
        if (e.key === "Escape") cb.current.onEscape();
      });
      d.addEventListener(
        "click",
        (e) => {
          const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
          if (!a || e.defaultPrevented) return;
          const url = new URL(a.href, w.location.href);
          if (url.protocol === "mailto:" || url.protocol === "tel:") return;
          if (url.origin !== w.location.origin) {
            e.preventDefault();
            window.open(url.href, "_blank", "noopener,noreferrer");
          } else if (safePath(url.pathname) !== url.pathname) {
            e.preventDefault();
            w.location.assign("/");
          }
        },
        true,
      );
    };
    f.addEventListener("load", hook);
    const id = window.setInterval(read, 300);
    return () => {
      f.removeEventListener("load", hook);
      clearInterval(id);
    };
  }, []);

  const w = () => frame.current?.contentWindow;
  return (
    <div className="rb">
      <div className="rb-bar">
        <div className="rb-nav">
          <button type="button" aria-label="Back" title="Back" onClick={() => w()?.history.back()}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M10 3 5 8l5 5" />
            </svg>
          </button>
          <button type="button" aria-label="Forward" title="Forward" onClick={() => w()?.history.forward()}>
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="m6 3 5 5-5 5" />
            </svg>
          </button>
          <button
            type="button"
            aria-label="Reload"
            title="Reload"
            onClick={() => {
              setLoading(true);
              w()?.location.reload();
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              <path d="M13 8a5 5 0 1 1-1.5-3.6M13 2.5V5h-2.5" />
            </svg>
          </button>
        </div>
        <p className="rb-address" aria-label="Address">
          <span className="rb-lock" aria-hidden="true" />
          <span className="rb-host">n2s</span>
          <span className="rb-path">{shownPath(path)}</span>
          {loading && <span className="rb-loading" aria-hidden="true" />}
        </p>
        <button type="button" className="rb-stand" onClick={onStandUp}>
          Stand up <kbd>Esc</kbd>
        </button>
      </div>
      <iframe ref={frame} className="rb-frame" src={first} title="The N2S site" />
    </div>
  );
}
