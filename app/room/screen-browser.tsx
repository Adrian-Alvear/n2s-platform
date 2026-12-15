"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type Ref } from "react";
import type { Project } from "../motion/projects";
import { SignatureStage } from "./signature";

/**
 * The monitor's browser (room v5): Still, Adrian's own browser — calm,
 * dark, keyboard-first, a vertical sidebar (address field, spaces of tabs,
 * "+ New tab", a dock) beside the page. Its look is copied from Still's own
 * stylesheet (/home/adrianwsl/browser, src/renderer/style.css: colours,
 * radii, the tab rows) and from the K15 miniature of it.
 *
 * The tabs are the N2S site's pages, in two spaces: Studio (Home, About,
 * Contact) and Work (the index and each case). One same-origin frame shows
 * the real page: real scrolling, links, hover states, laid out at the
 * screen's own pixel size. Still's New tab page is the K15 stage: each
 * project's live miniature, its name, its one line, prev / next and "Open
 * the case", which loads the real /work/<slug> in its tab.
 *
 * Keys, like Still's: Ctrl+L (or Ctrl+K) the address, Alt+← / Alt+→ back and
 * forward, Ctrl+R reload, Alt+↑ / Alt+↓ the previous / next tab, Alt+T a new
 * tab, ← / → and Enter on the New tab page; Esc stands up, even from inside
 * the page.
 *
 * Inside the frame:
 *  - /room never loads (no room inside the room): a link or a jump there is
 *    sent to the home page instead; /hub likewise (it is private).
 *  - Links that leave the site (GitHub, LinkedIn) open in a new tab, since
 *    most sites refuse to be framed; mailto: links work as usual.
 */
export type BrowserHandle = { go: (path: string) => void };

/** The New tab page's address. */
export const NEW_TAB = "newtab";

/** Paths the frame may show. Exported for tests. */
export function safePath(path: string) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return /^\/(room|hub)(\/|$|\?|#)/.test(p) ? "/" : p;
}

/** The address as shown in the bar: the host's name, then the path. */
export const shownPath = (path: string) => (path === "/" ? "" : path);

export type Tab = { key: string; title: string; path: string; space: "studio" | "work" };

/** The tabs: the site's pages, in Still's two spaces. Exported for tests. */
export function siteTabs(projects: { slug: string; title: string }[]): Tab[] {
  return [
    { key: "/", title: "Home", path: "/", space: "studio" },
    { key: "/about", title: "About", path: "/about", space: "studio" },
    { key: "/contact", title: "Contact", path: "/contact", space: "studio" },
    { key: "/work", title: "Work", path: "/work", space: "work" },
    ...projects.map((p): Tab => ({ key: `/work/${p.slug}`, title: p.title, path: `/work/${p.slug}`, space: "work" })),
  ];
}

/** What the address field resolves to: a path, or the first tab whose
 *  title matches the words typed. Exported for tests. */
export function resolveAddress(text: string, tabs: Tab[]) {
  const t = text
    .trim()
    .replace(/^https?:\/\/[^/]+/, "")
    .replace(/^n2s(?=\/|$)/, "");
  if (!t) return "/";
  if (t.startsWith("/")) return safePath(t);
  const q = t.toLowerCase();
  const hit = tabs.find((x) => x.title.toLowerCase() === q) ?? tabs.find((x) => x.title.toLowerCase().includes(q));
  return hit ? hit.path : safePath(`/${t}`);
}

const SPACES = [
  { key: "studio", name: "Studio", emoji: "🌿" },
  { key: "work", name: "Work", emoji: "🌊" },
] as const;

type Props = {
  start: string;
  projects: Project[];
  onPath?: (path: string) => void;
  onEscape: () => void;
  onStandUp: () => void;
  /** The camera is at the screen: the miniatures may mount. */
  live?: boolean;
  ref?: Ref<BrowserHandle>;
};

const pad = (n: number) => String(n).padStart(2, "0");
const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true">
    <path d={d} />
  </svg>
);
const I = {
  back: "M10 3 5 8l5 5",
  fwd: "m6 3 5 5-5 5",
  reload: "M13 8a5 5 0 1 1-1.5-3.6M13 2.5V5h-2.5",
  side: "M2.5 3.5h11v9h-11zM6 3.5v9",
  globe: "M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2Zm-6 6h12M8 2c1.8 2 1.8 10 0 12M8 2c-1.8 2-1.8 10 0 12",
  search: "M7 2.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Zm3.2 7.7L13.5 13.5",
  plus: "M8 3v10M3 8h10",
};

export function ScreenBrowser({ start, projects, onPath, onEscape, onStandUp, live = true, ref }: Props) {
  const tabs = useMemo(() => siteTabs(projects), [projects]);
  const frame = useRef<HTMLIFrameElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const [first] = useState(() => (start === NEW_TAB ? "/" : safePath(start)));
  /** Where the frame is; whether the New tab page is in front of it. */
  const [path, setPath] = useState(first);
  const [newTab, setNewTab] = useState(start === NEW_TAB);
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [pick, setPick] = useState(0);
  const [open, setOpen] = useState(false); // phones: the sidebar, over the page
  const cb = useRef({ onPath, onEscape });
  useEffect(() => {
    cb.current = { onPath, onEscape };
  });

  const win = () => frame.current?.contentWindow ?? null;
  const go = (p: string) => {
    const w = win();
    setNewTab(false);
    setOpen(false);
    if (!w) return;
    const next = safePath(p);
    let here = "";
    try {
      here = w.location.pathname + w.location.search;
    } catch {
      /* not loaded yet */
    }
    if (here !== next) {
      setLoading(true);
      w.location.assign(next);
    } else cb.current.onPath?.(next);
  };
  const openNewTab = () => {
    setNewTab(true);
    setOpen(false);
    cb.current.onPath?.(NEW_TAB);
  };
  const editAddress = () => {
    setDraft(newTab ? "" : `n2s${shownPath(path)}`);
    setEditing(true);
    requestAnimationFrame(() => address.current?.select());
  };

  // The tab that is showing; a page with no tab of its own (say /studio)
  // gets a passing tab in the Studio space, named by its document.
  const known = tabs.find((t) => t.path === path);
  const extra: Tab | null = known ? null : { key: path, title: title || path, path, space: "studio" };
  const all = extra ? [...tabs.slice(0, 3), extra, ...tabs.slice(3)] : tabs;
  const activeKey = newTab ? NEW_TAB : (known ?? extra)!.key;
  const step = (d: number) => {
    const order = [NEW_TAB, ...all.map((t) => t.key)];
    const i = order.indexOf(activeKey);
    const k = order[(i + d + order.length) % order.length]!;
    if (k === NEW_TAB) openNewTab();
    else go(all.find((t) => t.key === k)!.path);
  };

  // Still's keys, from the sidebar or from inside the page. Kept in a ref:
  // the frame's documents are hooked once and call the latest version.
  const keys = useRef<(e: KeyboardEvent) => boolean>(() => false);
  const handle = useRef({ go, openNewTab });
  useEffect(() => {
    handle.current = { go, openNewTab };
    keys.current = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && (k === "l" || k === "k")) {
        editAddress();
        return true;
      }
      if (ctrl && k === "r") {
        setLoading(true);
        win()?.location.reload();
        return true;
      }
      if (e.altKey && e.key === "ArrowLeft") {
        if (newTab) setNewTab(false);
        else win()?.history.back();
        return true;
      }
      if (e.altKey && e.key === "ArrowRight") {
        win()?.history.forward();
        return true;
      }
      if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
        step(e.key === "ArrowUp" ? -1 : 1);
        return true;
      }
      if (e.altKey && k === "t") {
        openNewTab();
        return true;
      }
      return false;
    };
  });
  useImperativeHandle(
    ref,
    () => ({
      go: (p: string) => (p === NEW_TAB ? handle.current.openNewTab() : handle.current.go(p)),
    }),
    [],
  );
  const onKeyDown = (e: ReactKeyboardEvent) => {
    if (keys.current(e.nativeEvent)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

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
      setTitle((f.contentDocument?.title ?? "").split(/\s[—–|·-]\s/)[0]!.trim());
      setPath((old) => {
        if (old !== p) {
          cb.current.onPath?.(p);
          setNewTab(false);
        }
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
        else if (keys.current(e)) e.preventDefault();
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

  const submit = () => {
    setEditing(false);
    go(resolveAddress(draft, tabs));
    frame.current?.focus();
  };
  const tabRow = (t: Tab) => (
    <li key={t.key}>
      <button type="button" className="sb-tab" aria-current={activeKey === t.key ? "page" : undefined} onClick={() => go(t.path)} title={t.title}>
        <span className="sb-fav">{loading && activeKey === t.key ? <i className="sb-spin" /> : <Icon d={I.globe} />}</span>
        <span className="sb-tab-title">{t.title}</span>
      </button>
    </li>
  );
  const p = projects[pick]!;
  const turn = (d: number) => setPick((k) => (k + d + projects.length) % projects.length);

  return (
    <div className="sb" onKeyDown={onKeyDown} data-open={open ? "" : undefined}>
      <aside className="sb-side" aria-label="Tabs">
        <div className="sb-titlebar">
          <button type="button" className="sb-icon sb-toggle" aria-label="Tabs" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
            <Icon d={I.side} />
          </button>
          <span className="sb-nav">
            <button type="button" className="sb-icon" aria-label="Back" title="Back  Alt ←" onClick={() => (newTab ? setNewTab(false) : win()?.history.back())}>
              <Icon d={I.back} />
            </button>
            <button type="button" className="sb-icon" aria-label="Forward" title="Forward  Alt →" onClick={() => win()?.history.forward()}>
              <Icon d={I.fwd} />
            </button>
            <button
              type="button"
              className="sb-icon"
              aria-label="Reload"
              title="Reload  Ctrl R"
              onClick={() => {
                setLoading(true);
                win()?.location.reload();
              }}
            >
              <Icon d={I.reload} />
            </button>
          </span>
          <button type="button" className="sb-stand sb-stand-top" onClick={onStandUp}>
            Stand up
          </button>
        </div>
        <div className="sb-address" data-empty={newTab && !editing ? "" : undefined}>
          <span className="sb-address-icon">
            <Icon d={newTab ? I.search : I.globe} />
          </span>
          {editing ? (
            <input
              ref={address}
              className="sb-address-in"
              aria-label="Address"
              value={draft}
              placeholder="Search or enter address"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setEditing(false)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submit();
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setEditing(false);
                }
              }}
            />
          ) : (
            <button type="button" className="sb-address-text" title="Ctrl L" onClick={editAddress}>
              {newTab ? (
                "Search or enter address"
              ) : (
                <>
                  <b>n2s</b>
                  {shownPath(path)}
                </>
              )}
            </button>
          )}
          {!editing && <kbd className="sb-kbd">Ctrl L</kbd>}
        </div>

        <nav className="sb-spaces">
          {SPACES.map((s) => (
            <section key={s.key} className="sb-space">
              <p className="sb-space-head">
                <span aria-hidden="true">{s.emoji}</span> {s.name}
              </p>
              <ol>
                {s.key === "studio" && newTab && (
                  <li>
                    <button type="button" className="sb-tab" aria-current="page" onClick={openNewTab}>
                      <span className="sb-fav">
                        <Icon d={I.search} />
                      </span>
                      <span className="sb-tab-title">New tab</span>
                    </button>
                  </li>
                )}
                {all.filter((t) => t.space === s.key).map(tabRow)}
              </ol>
              {s.key === "studio" && (
                <button type="button" className="sb-new" onClick={openNewTab} title="New tab  Alt T">
                  <span className="sb-fav">
                    <Icon d={I.plus} />
                  </span>
                  New tab
                </button>
              )}
            </section>
          ))}
        </nav>

        <div className="sb-dock">
          <span className="sb-dock-i" data-on="" aria-hidden="true">
            🌿
          </span>
          <span className="sb-dock-i" aria-hidden="true">
            🌊
          </span>
          <button type="button" className="sb-stand" onClick={onStandUp}>
            Stand up <kbd>Esc</kbd>
          </button>
        </div>
      </aside>

      <main className="sb-view">
        <iframe ref={frame} className="rb-frame sb-frame" src={first} title="The N2S site" data-hidden={newTab ? "" : undefined} />
        {newTab && (
          <div
            className="sb-home"
            onKeyDown={(e) => {
              if (e.altKey || e.ctrlKey || e.metaKey) return;
              if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
                e.preventDefault();
                turn(e.key === "ArrowRight" ? 1 : -1);
              } else if (e.key === "Enter" && !(e.target as Element).closest("button, a, input")) go(`/work/${p.slug}`);
            }}
          >
            <div className="sb-k15">
              <div className="sb-k15-copy">
                <p className="sb-k15-num">
                  {pad(pick + 1)} / {pad(projects.length)}
                </p>
                <h2 className="sb-k15-title" key={p.slug}>
                  {p.title}
                </h2>
                <p className="sb-k15-line">{p.summary}</p>
                <div className="sb-k15-nav">
                  <button type="button" aria-label="Previous project" onClick={() => turn(-1)}>
                    ←
                  </button>
                  <button type="button" aria-label="Next project" onClick={() => turn(1)}>
                    →
                  </button>
                  <button type="button" className="sb-k15-open" onClick={() => go(`/work/${p.slug}`)}>
                    Open the case
                  </button>
                </div>
              </div>
              <div className="sb-k15-stage">{live ? <SignatureStage projects={projects} index={pick} /> : null}</div>
            </div>
            <p className="sb-home-keys">
              <span>
                <kbd>←</kbd> <kbd>→</kbd> projects
              </span>
              <span>
                <kbd>Ctrl L</kbd> address
              </span>
              <span>
                <kbd>Alt ↑</kbd> <kbd>Alt ↓</kbd> tabs
              </span>
              <span>
                <kbd>Alt ←</kbd> back
              </span>
              <span>
                <kbd>Esc</kbd> stand up
              </span>
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
