"use client";

import { Fragment, useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from "react";
import type { Project } from "../motion/projects";
import { NEW_TAB, safePath, type BrowserHandle } from "./screen-browser";
import { SignatureStage } from "./signature";

/**
 * The monitor's screen (room v6, Adrian's choice): K15 itself — the page
 * /motion/kinetic on v2-polish, its default variant. The project's name
 * written big middle-left, its number and one real line, Prev / Next /
 * Open; on the right the signature stage, each project's live miniature.
 * Same switch: the old name's letters drop out, the new one's rise in, the
 * stage cross-fades to the next miniature (signature.tsx, copied from
 * v2-polish). Arrows, the wheel or the buttons move between projects.
 *
 * "Open" loads the real case page, /work/<slug>, inside the screen (a
 * same-origin frame; /room and /hub never load in it, outside links open in
 * a new tab), with "← All work" back to K15. Esc or Stand up returns to the
 * room, from anywhere on the screen.
 *
 * Layout and motion are copied from v2-polish app/motion/kinetic/kinetic.tsx
 * and motion.css, in container units of the screen instead of the viewport.
 * Every word comes from the work registry (lib/work-data.ts via PROJECTS).
 */
type Props = {
  projects: Project[];
  /** A path from the room: /work/<slug> picks that project. */
  start: string;
  onEscape: () => void;
  onStandUp: () => void;
  /** The camera has arrived: the miniatures may mount. */
  live: boolean;
  /** v7 phones: open this page full screen. */
  onExpand?: () => void;
  /** v7: the sound switch (its label and what a click does). */
  sound?: { label: string; toggle: () => void };
  ref?: Ref<BrowserHandle>;
};

const pad = (n: number) => String(n).padStart(2, "0");
const indexOf = (projects: Project[], path: string) => {
  const m = /^\/work\/([^/?#]+)/.exec(path);
  const k = m ? projects.findIndex((p) => p.slug === m[1]) : -1;
  return k;
};

/** One name split into letters for the drop-out / rise-in (K15's V1). */
function Letters({ text, mode }: { text: string; mode: "in" | "out" }) {
  const words = text.split(" ");
  const count = text.replace(/ /g, "").length;
  const step = 400 / Math.max(count - 1, 1);
  let n = 0;
  return (
    <span aria-hidden="true" className={`rk-name rk-${mode}`} style={{ "--step": `${step.toFixed(1)}ms` } as CSSProperties}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          <span className="rk-word">
            {[...w].map((ch, c) => (
              <span key={c} className="rk-l" style={{ "--i": n++ } as CSSProperties}>
                {ch}
              </span>
            ))}
          </span>
          {wi < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}

export function ScreenK15({ projects, start, onEscape, onStandUp, live, onExpand, sound, ref }: Props) {
  const [i, setI] = useState(() => Math.max(0, indexOf(projects, start)));
  const [prev, setPrev] = useState(-1);
  const [open, setOpen] = useState<string | null>(null);
  const at = useRef(i);
  const lock = useRef(0);
  const cb = useRef({ onEscape });
  useEffect(() => {
    cb.current = { onEscape };
  });

  const show = useCallback(
    (next: number) => {
      if (next === at.current) return;
      setPrev(at.current);
      at.current = next;
      setI(next);
    },
    [],
  );
  const go = useCallback(
    (dir: 1 | -1) => {
      const now = performance.now();
      if (now < lock.current) return;
      lock.current = now + 700;
      show((at.current + dir + projects.length) % projects.length);
    },
    [projects.length, show],
  );

  // From the room: a book or an object picks its project.
  useImperativeHandle(
    ref,
    () => ({
      go: (path: string) => {
        if (path === NEW_TAB) return;
        const k = indexOf(projects, path);
        if (k >= 0) {
          setOpen(null);
          show(k);
        }
      },
    }),
    [projects, show],
  );

  // K15's keys and wheel, while the stage is showing.
  useEffect(() => {
    if (!live || open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        go(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        go(-1);
      } else if (e.key === "Enter" && !(e.target as Element | null)?.closest?.("button, a, input")) {
        setOpen(projects[at.current]!.slug);
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [live, open, go, projects]);

  const p = projects[i]!;
  return (
    <div
      className="rk"
      onWheel={(e) => {
        if (!open && Math.abs(e.deltaY) > 12) go(e.deltaY > 0 ? 1 : -1);
      }}
    >
      <header className="rk-top">
        {open ? (
          <button type="button" className="rk-pill" onClick={() => setOpen(null)}>
            ← All work
          </button>
        ) : (
          <span className="rk-brand">N2S · Work</span>
        )}
        <span className="rk-tools">
          {sound && (
            <button type="button" className="rk-pill rk-quiet" onClick={sound.toggle}>
              {sound.label}
            </button>
          )}
          {onExpand && (
            <button type="button" className="rk-pill rk-quiet" onClick={onExpand}>
              Full screen
            </button>
          )}
          <button type="button" className="rk-pill" onClick={onStandUp}>
            Stand up <kbd>Esc</kbd>
          </button>
        </span>
      </header>

      {open ? (
        <CaseFrame slug={open} onEscape={() => cb.current.onEscape()} />
      ) : (
        <>
          <div className="rk-k5">
            <p className="rk-num">
              {pad(i + 1)} / {pad(projects.length)}
            </p>
            <div>
              <h2 aria-label={p.title} className="rk-title">
                {prev >= 0 && prev !== i && <Letters key={`out-${prev}-${i}`} text={projects[prev]!.title} mode="out" />}
                <Letters key={`in-${i}`} text={p.title} mode="in" />
              </h2>
              <p key={`s-${p.slug}`} className="rk-sum">
                {p.summary}
              </p>
            </div>
            <div className="rk-nav">
              <button type="button" className="rk-pill" onClick={() => go(-1)}>
                Prev
              </button>
              <button type="button" className="rk-pill" onClick={() => go(1)}>
                Next
              </button>
              <button type="button" className="rk-pill" onClick={() => setOpen(p.slug)}>
                Open
              </button>
            </div>
          </div>
          <div className="rk-stage">{live ? <SignatureStage projects={projects} index={i} /> : null}</div>
        </>
      )}
    </div>
  );
}

/** The real case page, in a same-origin frame. */
function CaseFrame({ slug, onEscape }: { slug: string; onEscape: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const esc = useRef(onEscape);
  useEffect(() => {
    esc.current = onEscape;
  });
  useEffect(() => {
    const f = frame.current;
    if (!f) return;
    const hook = () => {
      const w = f.contentWindow;
      const d = f.contentDocument;
      if (!w || !d) return;
      if (/^\/(room|hub)(\/|$)/.test(w.location.pathname)) {
        w.location.replace("/");
        return;
      }
      // Keys typed in the case page still press the desk keyboard's caps.
      const fwd = (e: KeyboardEvent, down: boolean) =>
        window.dispatchEvent(new CustomEvent("room-key", { detail: { code: e.code, down, repeat: e.repeat } }));
      d.addEventListener("keydown", (e) => {
        fwd(e, true);
        if (e.key === "Escape") esc.current();
      });
      d.addEventListener("keyup", (e) => fwd(e, false));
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
      w.focus();
    };
    f.addEventListener("load", hook);
    return () => f.removeEventListener("load", hook);
  }, []);
  return <iframe ref={frame} className="rk-frame" src={`/work/${slug}`} title="The case" />;
}
