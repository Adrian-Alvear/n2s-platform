"use client";

import type { CSSProperties, ReactNode } from "react";
import type { Project } from "../projects";

/**
 * K15 "signature stage" (round 15, after Stas Bondar): the stage is a
 * miniature of what each app does, rebuilt in DOM/SVG/CSS. One timeline:
 * every element carries its start time (--d) on a single clock that begins
 * when the miniature mounts (keyed per project, so it replays on switch),
 * and everything settles by ~5 s. No JS loop; reduced motion turns the
 * animations off and the base styles are the settled frame.
 *
 * Content rule: every word and number below is copied from lib/work-data.ts
 * or is visible in that project's own screenshot in public/work/ (noted per
 * miniature). Projects with no screenshot (Feed, keyhints, the family
 * dashboard) are labelled sketches built only from work-data phrases, with
 * grey bars where real content would go; nothing is invented.
 */
const at = (s: number, extra?: CSSProperties) => ({ "--d": `${s}s`, ...extra }) as CSSProperties;

export function Signature({ project }: { project: Project }) {
  const Mini = MINIS[project.slug];
  return (
    <div className="mo-k6-stage mo-sg absolute" data-slug={project.slug} aria-hidden="true">
      {Mini ? <Mini /> : <Fallback project={project} />}
    </div>
  );
}

function Sketch({ children }: { children: ReactNode }) {
  return (
    <div className="sg-sketch sg-in" style={at(0.2)}>
      {children}
    </div>
  );
}

/* ---- AXA: the Control screen (text from public/work/axa/control.webp) --- */
const LEFT = [
  ["AXA", "WORKING", "start goal (axa terminals)", "for 5d"],
  ["web", "WORKING", "reading the instruction", "for 16s"],
  ["landing", "WORKING", "reading the instruction", "for 11s"],
  ["infra", "WORKING", "verify gate · Bash · npm test", "for 5s"],
  ["gateway", "WORKING", "Read · README.md", "for 1m"],
] as const;
const RIGHT = [
  ["search", "NEEDS YOU", "npm run deploy:preview?", "waiting"],
  ["cli", "NEEDS YOU", "Bash: npm run deploy:preview", "waiting 2s"],
  ["billing", "NEEDS YOU", "npm run deploy:preview?", "waiting"],
  ["frontend", "WORKING", "← usability: done · the settings flow takes", "~16 min left"],
] as const;
const LOG = [
  ["11:35:04", "etl", "finished: Updated the README."],
  ["11:35:04", "AXA", "start goal (axa_terminals)"],
  ["11:35:04", "AXA", "looked for **/*.test.mjs"],
  ["11:35:05", "frontend", "got: next step"],
  ["11:35:05", "kiosk", "link fired → kiosk"],
  ["11:35:05", "gateway", "searched the web: chart library"],
  ["11:35:05", "frontend", "helper finished"],
] as const;
const STATUS = [
  ["14", "ACTIVE", "sessions open", 14 / 20],
  ["9", "WORKING", "busy right now", 9 / 14],
  ["3", "NEEDS YOU", "waiting on you", 3 / 14],
  ["25", "DONE TODAY", "of 88 runs", 25 / 88],
] as const;
function Lane({ row, d }: { row: readonly [string, string, string, string]; d: number }) {
  const needs = row[1] === "NEEDS YOU";
  return (
    <div className="sg-lane sg-in" style={at(d)} data-needs={needs ? "" : undefined}>
      <div>
        <b>{needs ? "▲" : "✻"} {row[0]}</b>
        <span className="sg-spark sg-grow" style={at(d + 0.25)} />
        <em>{row[1]}</em>
        <i>{row[3]}</i>
      </div>
      <div className="sg-type" style={at(d + 0.2)}>
        {row[2]}
      </div>
    </div>
  );
}
function Axa() {
  return (
    <div className="sg-term">
      <div className="sg-head sg-in" style={at(0)}>
        <b>◆ AXA</b>
        <span className="sg-tab">1 ◆ Control 3</span>
        <span>2 ▸ Sessions 15</span>
        <span className="sg-wide">3 ≡ Chats 0</span>
        <span className="sg-wide">4 ◇ Agents 7</span>
        <span className="sg-chip sg-pop" style={at(1.6)}>10 WORKING</span>
        <span>11:35</span>
      </div>
      <div className="sg-needs sg-flash-on" style={at(2.3)}>
        <b>▲ NEEDS YOU</b> billing <span>Do you want to proceed?</span>
        <span className="sg-wide sg-keys">y Yes · x No, and tell Claude…</span>
      </div>
      <div className="sg-status sg-wide">
        {STATUS.map(([n, label, sub, f], i) => (
          <div key={label} className="sg-in" style={at(0.25 + i * 0.1)}>
            <div>
              <b>{n}</b> {label}
            </div>
            <span className="sg-meter sg-grow" style={at(0.5 + i * 0.1, { "--f": f } as CSSProperties)} />
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="sg-lanes">
        <div>{LEFT.map((r, i) => <Lane key={r[0]} row={r} d={0.6 + i * 0.22} />)}</div>
        <div>{RIGHT.map((r, i) => <Lane key={r[0]} row={r} d={0.75 + i * 0.22} />)}</div>
      </div>
      <div className="sg-log sg-wide">
        {LOG.map(([time, who, what], i) => (
          <div key={i} className="sg-in" style={at(2.6 + i * 0.28)}>
            <span>{time}</span> <b>{who}</b> {what}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- Launches (public/work/launches/globe.webp and liftoff.webp) -------- */
const STRIP = [
  ["Oct 1 · Falcon 9", "Crew-13"],
  ["Oct 2 · Falcon Heavy", "NROL-97"],
  ["Oct 6 · Falcon 9", "SDA Tranche 1 Trans…"],
  ["Oct 7 · Nuri", "NeonSat-2 to 6"],
  ["Oct 9 · Long March 12", "Unknown Payload"],
] as const;
function Launches() {
  return (
    <div className="sg-space">
      <div className="sg-next sg-in" style={at(0)}>
        <small>NEXT</small>
        <b className="sg-count">
          {"T-12:08:43".split("").map((c, i) => (
            <span key={i} className="sg-drop" style={at(0.2 + i * 0.06)}>
              {c}
            </span>
          ))}
        </b>
        <span className="sg-wide">SDA Tranche 1 Transport Layer A · Falcon 9</span>
      </div>
      <svg className="sg-globe" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r="92" className="sg-draw" pathLength={1} style={at(0.3)} />
        {(
          [
            [58, 92, "VANDENBERG", 1.1],
            [128, 98, "CAPE CANAVERAL", 1.3],
            [150, 132, "GUIANA", 1.5],
          ] as const
        ).map(([x, y, name, d]) => (
          <g key={name} className="sg-in" style={at(d)}>
            <circle cx={x} cy={y} r="2.2" />
            <text x={x + 5} y={y + 2}>
              {name}
            </text>
          </g>
        ))}
        <circle cx="58" cy="92" r="7" className="sg-ring" style={at(1.4)} />
      </svg>
      <div className="sg-profile sg-in" style={at(1.8)}>
        <div>
          <small>ASCENT PROFILE</small>
          <em>SIMULATED</em>
        </div>
        <svg viewBox="0 0 100 50" preserveAspectRatio="none">
          <path d="M2 48 C 6 20, 20 8, 98 6" className="sg-draw" pathLength={1} style={at(2.1)} />
        </svg>
        <div>
          <small>162 km</small>
          <small>1,130 km downrange</small>
        </div>
      </div>
      <div className="sg-event sg-in" style={at(2.8)}>
        <div>
          <span>T+00:00:00</span>
          <em className="sg-ok">● OFFICIAL</em>
        </div>
        <b>Liftoff</b>
        <span>First upwards movement of the rocket</span>
      </div>
      <div className="sg-event sg-event-2 sg-in sg-wide" style={at(3.3)}>
        <div>
          <span>T+00:00:00</span>
          <em className="sg-ok">● OFFICIAL</em>
        </div>
        <b>Booster Ignition</b>
        <span>Ignition of the solid rocket boosters.</span>
      </div>
      <div className="sg-strip">
        {STRIP.map(([top, name], i) => (
          <div key={name} className="sg-in" style={at(0.9 + i * 0.12)} data-now={i === 2 ? "" : undefined}>
            <small>{top}</small>
            <b>{name}</b>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- Morning Brief (public/work/morning-brief/telegram.webp) ------------ */
const BRIEF: { h?: string; lines: string[] }[] = [
  { lines: ["Good morning, Adrian · Mon Dec 7 · ☁️ 2°C, snow later"] },
  {
    h: "Top 3",
    lines: [
      "1. Snow later (70%), high 13°C",
      "2. AXA: Finished the Morning Brief compact redesign overnight; all 69 tests…",
      "3. Launch: Long March 4B · Unknown Payload in 2d 3h",
    ],
  },
  { h: "🌞 Weather", lines: ["High 13°C · low 0°C · 70% snow", "Feels like -4°C · wind 25 km/h"] },
  { h: "🤖 AXA", lines: ["Finished the Morning Brief compact redesign overnight; all 69 tests green."] },
  {
    h: "📰 News",
    lines: [
      "• Materia-UI: A Final Fantasy VII UI component library · HN",
      "• Amazon’s Echo Time is back down to its Black Friday price · Verge",
    ],
  },
  { h: "🚀 Launch", lines: ["Long March 4B · Unknown Payload · Wed 18:25 · in 2d 3h"] },
];
function Brief() {
  let n = 0;
  const step = () => 0.9 + n++ * 0.22;
  return (
    <div className="sg-chat">
      <div className="sg-typing sg-window" style={at(0.05)}>
        <i />
        <i />
        <i />
      </div>
      <div className="sg-bubble sg-pop" style={at(0.75)}>
        <b className="sg-bot">Morning Brief bot</b>
        {BRIEF.map((s, i) => (
          <div key={i} className="sg-sec">
            {s.h && (
              <b className="sg-in" style={at(step())}>
                {s.h}
              </b>
            )}
            {s.lines.map((l) => (
              <div key={l} className="sg-in" style={at(step())}>
                {l}
              </div>
            ))}
          </div>
        ))}
        <small className="sg-in" style={at(step())}>
          7:00 AM
        </small>
      </div>
    </div>
  );
}

/* ---- Still (public/work/still/main.webp and command-bar.webp) ----------- */
function Still() {
  return (
    <div className="sg-browser">
      <aside>
        <div className="sg-url sg-in" style={at(0.1)}>
          data:text/html,%3C%2…
        </div>
        <div className="sg-space-name sg-in" style={at(0.35)}>
          ⌄ 🌿 Personal
        </div>
        {["Reading list", "Field notes", "+ New tab"].map((t, i) => (
          <div key={t} className="sg-tabrow sg-in" style={at(0.5 + i * 0.15)} data-on={i === 0 ? "" : undefined}>
            {t}
          </div>
        ))}
      </aside>
      <main>
        <h4 className="sg-in" style={at(0.9)}>
          Reading list
        </h4>
        <p className="sg-in" style={at(1.1)}>
          Essays and papers saved for a quiet afternoon.
        </p>
        <div className="sg-cmd sg-window" style={at(1.9)}>
          <div className="sg-cmd-in">
            ⌕{" "}
            <span className="sg-type" style={at(2.2, { "--n": 3, "--dur": "0.45s" } as CSSProperties)}>
              lis
            </span>
          </div>
          <div className="sg-cmd-row">
            <span>⌕ lis</span>
            <small>Search DuckDuckGo</small>
          </div>
          <div className="sg-cmd-row sg-wide">
            <span>data:text/html,%3C%21doctype…</span>
            <small>Switch to tab · 🌊 Work</small>
          </div>
          <div className="sg-cmd-foot">↑↓ select · ↵ open · &gt; commands · esc close</div>
        </div>
      </main>
    </div>
  );
}

/* ---- Feed: no screenshot; a sketch from work-data phrases only ---------- */
function Feed() {
  const rows = ["RSS", "YouTube channels", "GitHub users", "Blogs with no RSS"];
  return (
    <div className="sg-app">
      <Sketch>Sketch · no screenshot yet · labels from the project notes</Sketch>
      <div className="sg-list">
        {rows.map((r, i) => (
          <div key={i} className="sg-item sg-in" style={at(0.4 + i * 0.18)}>
            <small>{r}</small>
            <span className="sg-bar" style={{ width: `${78 - ((i * 13) % 30)}%` }} />
            <span className="sg-bar sg-bar-thin" style={{ width: `${52 - ((i * 7) % 18)}%` }} />
            {i === 1 && (
              <em className="sg-chip sg-pop" style={at(2.4)}>
                Covered by three or more sources
              </em>
            )}
          </div>
        ))}
        <div className="sg-why sg-pop" style={at(3.0)}>
          <b>Why am I seeing this?</b>
          <span>Boost and bury terms · the source’s priority · words shared with items opened or saved</span>
        </div>
      </div>
      <div className="sg-side sg-wide">
        <b className="sg-in" style={at(1.4)}>
          Trending
        </b>
        {["Hacker News", "Wikipedia page views", "Bluesky", "Hugging Face", "Lobsters"].map((s, i) => (
          <div key={s} className="sg-in" style={at(1.6 + i * 0.15)}>
            {s}
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- keyhints: no screenshot; a sketch from work-data phrases only ------ */
function Keyhints() {
  return (
    <div className="sg-desk">
      <Sketch>Sketch · no screenshot yet · labels from the project notes</Sketch>
      {["Firefox", "Windows Terminal", "File Explorer"].map((t, i) => (
        <div key={t} className="sg-win" data-i={i}>
          <div className="sg-win-bar">{t}</div>
          <span className="sg-bar" />
          <span className="sg-bar sg-bar-thin" />
        </div>
      ))}
      <div className="sg-focus" />
      <div className="sg-alt sg-window" style={at(0.5)}>
        <kbd>Alt</kbd> + <kbd>Q</kbd>
      </div>
      <div className="sg-which sg-window" style={at(0.9)}>
        {["Snap", "Tile", "Swap", "Resize", "Move to another display", "Cycle the four layouts", "Undo (last 20 changes)"].map(
          (a, i) => (
            <div key={a} className="sg-in" style={at(1.0 + i * 0.08)}>
              › {a}
            </div>
          ),
        )}
      </div>
    </div>
  );
}

/* ---- Family dashboard: private data; a sketch of what it has ------------ */
function Family() {
  const tiles = [
    "Budget by category",
    "Spending history",
    "Recurring costs",
    "News",
  ];
  return (
    <div className="sg-dash">
      <Sketch>Sketch · real household data stays private</Sketch>
      <div className="sg-dash-top sg-in" style={at(0.3)}>
        <b>N2S family dashboard</b>
        <span className="sg-chip">Cloudflare Access</span>
        <span className="sg-chip sg-wide">admin · viewer</span>
      </div>
      <div className="sg-tiles">
        {tiles.map((t, i) => (
          <div key={t} className="sg-tile sg-pop" style={at(0.6 + i * 0.18)}>
            <small>{t}</small>
            <div className="sg-cols">
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <span key={k} className="sg-rise" style={at(1.0 + i * 0.18 + k * 0.06, { "--h": `${30 + ((k * 37 + i * 23) % 60)}%` } as CSSProperties)} />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---- Fallback: the screenshot with a code-built cursor and chip --------- */
function Fallback({ project }: { project: Project }) {
  if (!project.shot) return <div className="sg-name">{project.title}</div>;
  return (
    <div className="sg-shot">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={project.shot.src} alt="" />
      <span className="sg-cursor sg-in" style={at(0.8)} />
    </div>
  );
}

const MINIS: Record<string, () => ReactNode> = {
  axa: Axa,
  launches: Launches,
  "morning-brief": Brief,
  still: Still,
  feed: Feed,
  keyhints: Keyhints,
  "family-dashboard": Family,
};
