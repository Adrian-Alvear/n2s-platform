"use client";

import type { CSSProperties, ReactNode } from "react";
import type { Project } from "../projects";

/**
 * K15 "signature stage" (rounds 15–16, after Stas Bondar): the stage is a
 * miniature of what each app does, rebuilt in DOM/SVG/CSS. One timeline:
 * every element carries its start (--d) and, for a passing state, its end
 * (--e) on a single clock that starts when the miniature mounts (keyed per
 * project, so it replays on switch). Sequences run 6–10 s, then settle. No
 * JS loop; with reduced motion the animations are off and the base styles
 * are the settled frame (passing states are hidden by default).
 *
 * Content rule: every word and number is copied from lib/work-data.ts, the
 * project's screenshots in public/work/, or (Still) the real app's own
 * screenshots and key bindings in its repo. Projects with no screenshot
 * (Feed, keyhints, the family dashboard) are labelled sketches built only
 * from work-data phrases, with grey bars where real content would go.
 */
const at = (s: number, extra?: CSSProperties) => ({ "--d": `${s}s`, ...extra }) as CSSProperties;
/** A passing state: shown from d to e (seconds), hidden before and after. */
const span = (d: number, e: number) => ({ "--d": `${d}s`, "--e": `${e}s` }) as CSSProperties;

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
/** A key press hint: keycaps and what they do, shown from d to e. */
function Keys({ keys, label, d, e, className = "" }: { keys: string[]; label?: string; d: number; e: number; className?: string }) {
  return (
    <div className={`sg-hint sg-until ${className}`} style={span(d, e)}>
      {keys.map((k) => (
        <kbd key={k}>{k}</kbd>
      ))}
      {label && <span>{label}</span>}
    </div>
  );
}
/** Content that changes over time: each state shows from its time to the
 *  next one's; the last state is the settled one. */
function States({ steps }: { steps: [number, ReactNode][] }) {
  return (
    <span className="sg-stack">
      {steps.map(([t, node], i) => {
        const next = steps[i + 1];
        return next ? (
          <span key={i} className="sg-until" style={span(t, next[0])}>
            {node}
          </span>
        ) : (
          <span key={i} className="sg-in" style={at(t)}>
            {node}
          </span>
        );
      })}
    </span>
  );
}

/* ==== AXA: the Control screen (public/work/axa/control.webp) =========== */
type LaneRow = { name: string; steps: [number, string, string, string][] };
const LEFT: LaneRow[] = [
  { name: "AXA", steps: [[0, "WORKING", "start goal (axa terminals)", "for 5d"]] },
  { name: "web", steps: [[0, "WORKING", "reading the instruction", "for 16s"]] },
  { name: "landing", steps: [[0, "WORKING", "reading the instruction", "for 11s"]] },
  { name: "infra", steps: [[0, "WORKING", "verify gate · Bash · npm test", "for 5s"]] },
  { name: "gateway", steps: [[0, "WORKING", "Read · README.md", "for 1m"]] },
  { name: "api", steps: [[0, "WORKING", "reading the instruction", "~15 min left"]] },
];
const RIGHT: LaneRow[] = [
  { name: "search", steps: [[0, "NEEDS YOU", "npm run deploy:preview?  y yes · x no", "waiting"]] },
  { name: "cli", steps: [[0, "NEEDS YOU", "Bash: npm run deploy:preview", "waiting 2s"]] },
  {
    name: "billing",
    steps: [
      [0, "NEEDS YOU", "npm run deploy:preview?", "waiting"],
      [4.1, "WORKING", "Bash: npm run deploy:preview", ""],
    ],
  },
  { name: "kiosk", steps: [[0, "WORKING", "reading the instruction", "<1 min left"]] },
  { name: "jobs", steps: [[0, "WORKING", "reading the instruction", "~16 min left"]] },
  {
    name: "frontend",
    steps: [
      [0, "WORKING", "reading the instruction", "~16 min left"],
      [5.9, "WORKING", "← usability: done · the settings flow takes", "~16 min left"],
    ],
  },
];
const LOG = [
  ["11:35:04", "etl", "finished: Updated the README."],
  ["11:35:04", "AXA", "start goal (axa_terminals)"],
  ["11:35:04", "AXA", "looked for **/*.test.mjs"],
  ["11:35:04", "AXA", "searched TODO"],
  ["11:35:05", "frontend", "got: next step"],
  ["11:35:05", "kiosk", "link fired → kiosk"],
  ["11:35:05", "kiosk", "got: [AXA link: docs just finished] the ne…"],
  ["11:35:05", "gateway", "searched the web: chart library"],
  ["11:35:05", "frontend", "helper finished"],
] as const;
const AGENTS = [
  ["Explore", "in AXA", "Glob · **/*.test.mjs", "3 steps · 0m"],
  ["researcher", "in AXA", "Glob · **/*.test.mjs", "3 steps · 0m"],
  ["researcher", "in AXA", "Grep · TODO", "3 steps · 0m"],
  ["Plan", "in web", "Bash · npm run build", "1 step · 1m"],
] as const;
function Lane({ row, d }: { row: LaneRow; d: number }) {
  const last = row.steps.length - 1;
  return (
    <div className="sg-lane sg-in" style={at(d)}>
      {row.steps.map(([t, status, detail, time], i) => {
        const needs = status === "NEEDS YOU";
        const passing = i < last;
        const cls = passing ? "sg-until" : i > 0 ? "sg-in" : "";
        const style = passing ? span(t, row.steps[i + 1]![0]) : i > 0 ? at(t) : undefined;
        return (
          <div key={i} className={`sg-lane-state ${cls}`} style={style} data-needs={needs ? "" : undefined}>
            <div>
              <b>
                {needs ? "▲" : "✻"} {row.name}
              </b>
              <span className="sg-spark sg-grow" style={at(d + 0.25)} />
              <em>{status}</em>
              <i>{time}</i>
            </div>
            <div className={`sg-type ${detail.startsWith("←") ? "sg-done" : ""}`} style={at(i === 0 ? d + 0.2 : t + 0.1)}>
              {detail}
            </div>
          </div>
        );
      })}
    </div>
  );
}
const COUNTS: [[number, string][], string, string, number][] = [
  [[[0, "14"]], "ACTIVE", "sessions open", 14 / 20],
  [[[0, "9"], [4.1, "10"]], "WORKING", "busy right now", 0.62],
  [[[0, "3"], [4.1, "2"]], "NEEDS YOU", "waiting on you", 0.2],
  [[[0, "25"]], "DONE TODAY", "of 88 runs", 25 / 88],
];
function Axa() {
  return (
    <div className="sg-term">
      <div className="sg-head sg-in" style={at(0)}>
        <b>◆ AXA</b>
        <span className="sg-tab">1 ◆ Control 3</span>
        <span>2 ▸ Sessions 15</span>
        <span className="sg-wide">3 ≡ Chats 0</span>
        <span className="sg-wide">4 ◇ Agents 7</span>
        <span className="sg-wide">5 ▣ Projects 0</span>
        <span className="sg-chip sg-pop" style={at(4.2)}>
          10 WORKING
        </span>
        <span>11:35</span>
      </div>
      <div className="sg-needs sg-in" style={at(0.9)}>
        <States
          steps={[
            [
              0.9,
              <>
                <b>▲ NEEDS YOU</b> billing <span>Do you want to proceed?</span>
              </>,
            ],
            [
              4.1,
              <>
                <b>▲ NEEDS YOU</b> search <span>npm run deploy:preview?</span>
              </>,
            ],
          ]}
        />
        <span className="sg-wide sg-keys">
          <span className="sg-press" style={at(3.6)}>
            y Yes
          </span>{" "}
          · x No, and tell Claude… · ! go there
        </span>
      </div>
      <div className="sg-status">
        {COUNTS.map(([n, label, sub, f], i) => (
          <div key={label} className={`sg-in ${i === 3 ? "sg-wide" : ""}`} style={at(0.25 + i * 0.1)}>
            <div>
              <b>
                <States steps={n} />
              </b>{" "}
              {label}
            </div>
            <span className="sg-meter sg-grow" style={at(0.5 + i * 0.1, { "--f": f } as CSSProperties)} />
            <small>{sub}</small>
          </div>
        ))}
      </div>
      <div className="sg-mid">
        <div className="sg-lanes">
          <div className="sg-panel-title">LIVE · 12 sessions · 3 need you · 2 idle · 23 agents</div>
          <div className="sg-lane-cols">
            <div>{LEFT.map((r, i) => <Lane key={r.name} row={r} d={0.6 + i * 0.16} />)}</div>
            <div>{RIGHT.map((r, i) => <Lane key={r.name} row={r} d={0.7 + i * 0.16} />)}</div>
          </div>
        </div>
        <div className="sg-wait sg-wide sg-in" style={at(1.4)}>
          <div className="sg-panel-title">
            WAITING ON YOU ·{" "}
            <States
              steps={[
                [1.4, "3 waiting"],
                [4.1, "2 waiting"],
              ]}
            />
          </div>
          <div className="sg-until" style={span(1.4, 4.1)}>
            <div>
              SESSION <b>billing</b>
            </div>
            <div>WHERE ~/code/billing</div>
            <p>Do you want to proceed?</p>
            <div className="sg-choice sg-press" style={at(3.6)}>
              1. Yes
            </div>
            <div>2. No, and tell Claude what to do (esc)</div>
          </div>
          <div className="sg-in" style={at(4.1)}>
            answer in the yellow bar: y yes · x no · ! go there
          </div>
          <div className="sg-commander sg-in" style={at(2.0)}>
            <div className="sg-panel-title">COMMANDER</div>
            <div>
              ◆ AXA <span>start goal (axa termina…</span> <em>WORKING</em>
            </div>
            <div>Started.</div>
          </div>
        </div>
      </div>
      <div className="sg-bottom">
        <div className="sg-agents sg-wide">
          <div className="sg-panel-title">AGENTS AT WORK · 23 running</div>
          {AGENTS.map(([who, where, what, steps], i) => (
            <div key={i} className="sg-in" style={at(1.8 + i * 0.2)}>
              <b>{who}</b> {where} <i>{steps}</i>
              <div>{what}</div>
            </div>
          ))}
        </div>
        <div className="sg-log">
          <div className="sg-panel-title">LOG · live</div>
          {LOG.map(([time, who, what], i) => (
            <div key={i} className="sg-in" style={at(i < 3 ? 1.0 + i * 0.15 : 2.4 + (i - 3) * 0.75)}>
              <span>{time}</span> <b>{who}</b> {what}
            </div>
          ))}
        </div>
      </div>
      <div className="sg-foot sg-in sg-wide" style={at(0.5)}>
        ⏎ open · Space next that needs you · y/x answer · : talk to AXA · w what’s up · ↑↓ pick session
      </div>
      <Keys keys={["y"]} label="Yes" d={3.4} e={4.4} />
    </div>
  );
}

/* ==== Launches (public/work/launches/globe.webp, liftoff.webp) ========== */
const STRIP_A = [
  ["Oct 1 · Falcon 9", "Crew-13"],
  ["Oct 1 · Falcon 9", "Transporter 18 (Dedi…"],
  ["Oct 2 · Falcon Heavy", "NROL-97"],
  ["Oct 6 · Falcon 9", "SDA Tranche 1 Trans…"],
  ["Oct 7 · Nuri", "NeonSat-2 to 6"],
  ["Oct 9 · Long March 12", "Unknown Payload"],
  ["Oct 10 · Falcon 9", "Starlink Group 15-25"],
  ["Oct 13 · Falcon 9", "Dragon CRS-2 SpX-…"],
] as const;
const STRIP_B = [
  ["Mar 30 · Falcon 9", "Transporter 16 (Dedi…"],
  ["Mar 30 · Falcon 9", "Starlink Group 10-44"],
  ["Apr 1 · Space Launch System (SLS)", "Artemis II"],
  ["Apr 2 · Falcon 9", "Starlink Group 10-58"],
  ["Apr 3 · Tianlong-3", "Demo Flight"],
  ["Apr 4 · Atlas V 551", "Amazon Leo (LA-05)"],
] as const;
const SWITCH = 4.4;
/** The story moves on to the second event card. */
const EVENT = 7.0;
function Launches() {
  return (
    <div className="sg-space">
      {/* Scene A: the globe and the next launch, until the story opens. */}
      <div className="sg-scene sg-until" style={span(0, SWITCH)}>
        <div className="sg-brand">● LAUNCHES</div>
        <div className="sg-next">
          <small>NEXT</small>
          <b className="sg-count">
            {"T-12:08:43".split("").map((c, i) => (
              <span key={i} className="sg-drop" style={at(0.2 + i * 0.05)}>
                {c}
              </span>
            ))}
          </b>
          <span className="sg-wide">SDA Tranche 1 Transport Layer A · Falcon 9</span>
        </div>
        <div className="sg-ll2 sg-wide">● LL2 · 3h ago</div>
        <svg className="sg-globe" viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="92" className="sg-draw" pathLength={1} style={at(0.3)} />
          <circle cx="44" cy="96" r="8" className="sg-ring" style={at(1.2)} />
          {(
            [
              [44, 96, "VANDENBERG  T-12:08:43", 0.9],
              [120, 104, "CAPE CANAVERAL", 1.1],
              [150, 142, "GUIANA", 1.3],
            ] as const
          ).map(([x, y, name, d]) => (
            <g key={name} className="sg-in" style={at(d)}>
              <circle cx={x} cy={y} r="2.2" />
              <text x={x + 5} y={y + 2}>
                {name}
              </text>
            </g>
          ))}
        </svg>
        <div className="sg-nextcard sg-in" style={at(1.6)}>
          <div>
            <small>NEXT LAUNCH</small>
            <em>● GO</em>
          </div>
          <b>T-12:08:43</b>
          <strong>SDA Tranche 1 Transport Layer A</strong>
          <span>Falcon 9 · SpaceX · Vandenberg</span>
          <small>Oct 6, 2026 · 08:17 UTC</small>
          <div className="sg-btn sg-press" style={at(3.9)}>
            Open mission story →
          </div>
        </div>
        <div className="sg-strip">
          <small className="sg-wide">FILTER ‹ ›</small>
          <div className="sg-strip-track sg-slide" style={at(1.4)}>
            {STRIP_A.map(([top, name], i) => (
              <div key={i} data-now={i === 3 ? "" : undefined}>
                <small>{top}</small>
                <b>{name}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* Scene B: the mission story (the settled frame). */}
      <div className="sg-scene sg-in" style={at(SWITCH)}>
        <div className="sg-brand">← GLOBE</div>
        <div className="sg-next">
          <small>NEXT</small>
          <b className="sg-count">T-12:07:20</b>
          <span className="sg-wide">SDA Tranche 1 Transport Layer A · Falcon 9</span>
        </div>
        <div className="sg-ll2 sg-wide">Scroll to fly the mission, event by event.</div>
        <div className="sg-profile">
          <div>
            <small>ASCENT PROFILE</small>
            <em>SIMULATED</em>
          </div>
          <svg viewBox="0 0 100 50" preserveAspectRatio="none">
            <path d="M2 48 C 6 20, 20 8, 98 6" className="sg-draw" pathLength={1} style={at(SWITCH + 0.3)} />
          </svg>
          <div>
            <small>162 km</small>
            <small>1,130 km downrange</small>
          </div>
        </div>
        <div className="sg-clock sg-in" style={at(SWITCH + 0.5)}>
          <div>
            <small>STORY CLOCK</small>
            <em className="sg-ok">● OFFICIAL</em>
          </div>
          <b>T+00:00:00</b>
          <strong>
            <States
              steps={[
                [SWITCH, "Liftoff"],
                [EVENT, "Booster Ignition"],
              ]}
            />
          </strong>
          <dl>
            <dt>ALTITUDE</dt>
            <dd>0.0 km</dd>
            <dt>SPEED</dt>
            <dd>0 km/h</dd>
            <dt>INERTIAL</dt>
            <dd>1,468 km/h</dd>
            <dt>DOWNRANGE</dt>
            <dd>0 km</dd>
          </dl>
          <p className="sg-wide">
            <em className="sg-recon">● RECON.</em> Simulated, not telemetry: a physics model of Space Launch System
            timed to this launch’s events.
          </p>
        </div>
        <svg className="sg-rocket sg-in" style={at(SWITCH + 0.2)} viewBox="0 0 40 120">
          <rect x="27" y="12" width="5" height="98" className="sg-tower" />
          <rect x="15" y="30" width="8" height="78" rx="2" className="sg-core" />
          <rect x="10.5" y="44" width="4" height="64" rx="2" className="sg-srb" />
          <rect x="23.5" y="44" width="4" height="64" rx="2" className="sg-srb" />
          <path d="M15 30 L19 10 L23 30 Z" className="sg-srb" />
          <ellipse cx="19" cy="112" rx="16" ry="3" className="sg-pad" />
        </svg>
        <div className="sg-event sg-ev-1 sg-in" style={at(SWITCH + 0.7)}>
          <div>
            <span>T+00:00:00</span>
            <em className="sg-ok">● OFFICIAL</em>
          </div>
          <b>Liftoff</b>
          <span>First upwards movement of the rocket</span>
          <small>VEHICLE</small>
        </div>
        <div className="sg-event sg-ev-2 sg-in" style={at(SWITCH + 0.9)}>
          <div>
            <span>T+00:00:00</span>
            <em className="sg-ok">● OFFICIAL</em>
          </div>
          <b>Booster Ignition</b>
          <span>Ignition of the solid rocket boosters.</span>
          <small>BOOSTERS</small>
        </div>
        <div className="sg-strip">
          <small className="sg-wide">FILTER ‹ ›</small>
          <div className="sg-strip-track">
            {STRIP_B.map(([top, name], i) => (
              <div key={i} className="sg-in" style={at(SWITCH + 0.3 + i * 0.08)} data-now={i === 2 ? "" : undefined}>
                <small>{top}</small>
                <b>{name}</b>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ==== Morning Brief (public/work/morning-brief/telegram.webp) =========== */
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
      "• Ask HN: Were you notified by DoorDash about its 274M-account data… · HN",
      "• Kindle books are getting author commentaries · Verge",
    ],
  },
  { h: "🚀 Launch", lines: ["Long March 4B · Unknown Payload · Wed 18:25 · in 2d 3h"] },
];
function Brief() {
  let n = 0;
  const step = () => 1.0 + n++ * 0.26;
  return (
    <div className="sg-chat">
      <div className="sg-typing sg-window" style={at(0.15)}>
        <i />
        <i />
        <i />
      </div>
      <div className="sg-scroll" style={at(6.6)}>
        <div className="sg-bubble sg-pop" style={at(0.85)}>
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
    </div>
  );
}

/* ==== Still (public/work/still/*, the app's own shots in browser-fx) ==== */
const T_CMD = 1.5;
const T_SET = 4.3;
const T_HOME2 = 6.0;
const T_READ = 7.0;
const T_BACK = 8.4;
function Home() {
  return (
    <div className="sg-home">
      <div className="sg-clock-big">15:57</div>
      <div className="sg-greet">Good afternoon</div>
      <div className="sg-search">
        ⌕ <span>Search or enter address</span>
        <kbd>Ctrl L</kbd>
      </div>
      <small className="sg-label">SHORTCUTS</small>
      <div className="sg-shortcut">
        <span>+</span>
        Add shortcut
      </div>
      <div className="sg-home-foot sg-wide">
        <span>New private window</span>
        <span>⚙ Customize</span>
      </div>
    </div>
  );
}
const SETTINGS_NAV = ["Appearance", "Layout", "Pages", "Search", "Privacy and blocking", "Tabs", "Bookmarks", "Passwords", "Downloads", "Import & data", "Shortcuts", "About"];
function Settings() {
  return (
    <div className="sg-settings">
      <div className="sg-set-head">
        <b>⚙ Settings</b>
        <span className="sg-wide">Search settings</span>
      </div>
      <div className="sg-set-body">
        <ul className="sg-wide">
          {SETTINGS_NAV.map((s, i) => (
            <li key={s} data-on={i === 0 ? "" : undefined}>
              {s}
            </li>
          ))}
        </ul>
        <div className="sg-set-main">
          <div className="sg-row">
            <b>Appearance</b>
            <span className="sg-wide">Reset to defaults</span>
          </div>
          <div className="sg-row">
            <b>Theme</b>
            <span className="sg-seg">
              <i data-on="">Dark</i>
              <i>Light</i>
              <i>System</i>
            </span>
          </div>
          <div className="sg-row">
            <b>Accent colour</b>
            <span className="sg-dots">
              <i style={{ background: "#8fc9b0" }} data-on="" />
              <i style={{ background: "#8fb3e8" }} />
              <i style={{ background: "#e6c070" }} />
              <i style={{ background: "#e59ab0" }} />
            </span>
          </div>
          <div className="sg-row">
            <span>
              <b>Compact mode</b>
              <small>Denser tabs, smaller paddings and a thinner sidebar.</small>
            </span>
            <span className="sg-toggle" />
          </div>
          <div className="sg-row">
            <span>
              <b>Sidebar width</b>
              <small>Width of the tabs sidebar.</small>
            </span>
            <span>240px</span>
          </div>
          <div className="sg-row">
            <span>
              <b>Motion</b>
              <small>Reduced turns off animations. Your system setting is always respected.</small>
            </span>
            <span className="sg-seg">
              <i data-on="">Full</i>
              <i>Reduced</i>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
function Still() {
  return (
    <div className="sg-browser">
      <aside className="sg-in" style={at(0)}>
        <div className="sg-chrome">▯ ‹ › ↻</div>
        <div className="sg-url">
          <States
            steps={[
              [0, "⌕ Search or enter address"],
              [T_SET, "⌕ Settings"],
              [T_HOME2, "⌕ Search or enter address"],
              [T_READ, "◎ data:text/html,%3C%2…"],
              [T_BACK, "⌕ Search or enter address"],
            ]}
          />
        </div>
        <div className="sg-ess">◎</div>
        <div className="sg-space-name">⌄ 🌿 Personal</div>
        <div className="sg-tabs">
          <span className="sg-tab-hl" />
          <div className="sg-tabrow">◎ Reading list</div>
          <div className="sg-tabrow">◎ Field notes</div>
          <div className="sg-tabrow">
            <States
              steps={[
                [0, "◎ New tab"],
                [T_SET, "⚙ Settings"],
                [T_HOME2, "◎ New tab"],
              ]}
            />
          </div>
          <div className="sg-tabrow sg-muted">+ New tab</div>
        </div>
        <div className="sg-dock">
          <span>🌿</span>
          <span>🌊</span>
          <span>+</span>
          <span className="sg-dock-r">↓ ✦ ◉ ⚙</span>
        </div>
      </aside>
      <main>
        <div className="sg-pane sg-until" style={span(0, T_SET)}>
          <Home />
        </div>
        <div className="sg-pane sg-until" style={span(T_SET, T_HOME2)}>
          <Settings />
        </div>
        <div className="sg-pane sg-until" style={span(T_HOME2, T_READ)}>
          <Home />
        </div>
        <div className="sg-pane sg-light sg-until" style={span(T_READ, T_BACK)}>
          <div className="sg-page">
            <h4>Reading list</h4>
            <p>Essays and papers saved for a quiet afternoon.</p>
          </div>
        </div>
        <div className="sg-pane sg-in" style={at(T_BACK)}>
          <Home />
        </div>
        <div className="sg-pane sg-dim sg-until" style={span(T_CMD + 0.1, T_SET - 0.4)} />
        <div className="sg-cmd sg-until" style={span(T_CMD + 0.1, T_SET - 0.4)}>
          <div className="sg-cmd-in">
            ⌕{" "}
            <span className="sg-type" style={at(T_CMD + 0.5, { "--n": 3, "--dur": "0.5s" } as CSSProperties)}>
              lis
            </span>
          </div>
          <div className="sg-cmd-rows sg-in" style={at(T_CMD + 1.0)}>
            <span className="sg-cmd-hl" />
            <div className="sg-cmd-row">
              <span>⌕ lis</span>
              <small>Search DuckDuckGo</small>
            </div>
            <div className="sg-cmd-row">
              <span>▭ data:text/html,%3C%21doctype…</span>
              <small className="sg-wide">Switch to tab · 🌊 Work</small>
            </div>
          </div>
          <div className="sg-cmd-foot">↑↓ select · ↵ open · &gt; commands · esc close</div>
        </div>
      </main>
      <Keys keys={["Ctrl", "K"]} label="command bar" d={0.8} e={2.0} />
      <Keys keys={["↓"]} label="select" d={2.7} e={3.5} />
      <Keys keys={["esc"]} label="close" d={3.5} e={4.15} />
      <Keys keys={["Ctrl", ","]} label="settings" d={4.15} e={5.3} />
      <Keys keys={["Alt", "←"]} label="back" d={T_HOME2 - 0.4} e={T_HOME2 + 0.8} />
      <Keys keys={["Ctrl", "Tab"]} label="next tab" d={T_READ - 0.4} e={T_READ + 0.9} />
      <Keys keys={["Ctrl", "Shift", "Tab"]} label="previous tab" d={T_BACK - 0.4} e={T_BACK + 0.8} />
    </div>
  );
}

/* ==== Feed: no screenshot; a sketch from work-data phrases only ========= */
const FEED_ROWS = ["RSS", "YouTube channels", "GitHub users", "Blogs with no RSS"];
function FeedRows({ d }: { d?: number }) {
  return (
    <>
      <small className="sg-note">Time first: relevance halves every two days of age</small>
      {FEED_ROWS.map((r, i) => (
        <div key={r} className={`sg-item ${d !== undefined ? "sg-in" : ""}`} style={d !== undefined ? at(d + i * 0.18) : undefined}>
          <small>{r}</small>
          <span className="sg-bar" style={{ width: `${78 - ((i * 13) % 30)}%` }} />
          <span className="sg-bar sg-bar-thin" style={{ width: `${52 - ((i * 7) % 18)}%` }} />
        </div>
      ))}
    </>
  );
}
function Feed() {
  return (
    <div className="sg-app">
      <Sketch>Sketch · no screenshot yet · labels from the project notes</Sketch>
      <div className="sg-app-main">
        <div className="sg-app-nav sg-in" style={at(0.1)}>
          <States steps={[[0, <b key="a">Feed</b>], [3.6, "Feed"], [7.4, <b key="b">Feed</b>]]} />
          <States steps={[[0, "Stories"], [3.6, <b key="a">Stories</b>], [5.4, "Stories"]]} />
          <States steps={[[0, "Trending"], [5.4, <b key="a">Trending</b>], [7.4, "Trending"]]} />
          <span className="sg-wide">Catch-up</span>
          <span className="sg-wide">Weekly recap</span>
        </div>
        <div className="sg-app-body">
          <div className="sg-pane sg-until" style={span(0, 3.6)}>
            <FeedRows d={0.4} />
            <div className="sg-why sg-pop" style={at(1.8)}>
              <b>Why am I seeing this?</b>
              <span>A 0–100 score from boost and bury terms, the source’s priority, and words shared with items opened or saved.</span>
            </div>
          </div>
          <div className="sg-pane sg-until" style={span(3.6, 5.4)}>
            <small className="sg-note">Items covering the same news are grouped</small>
            {[0, 1].map((g) => (
              <div key={g} className="sg-story sg-in" style={at(3.7 + g * 0.3)}>
                <span className="sg-bar" style={{ width: g ? "58%" : "70%" }} />
                {g === 0 && <em className="sg-chip">Covered by three or more sources</em>}
                {[0, 1, 2].map((k) => (
                  <span key={k} className="sg-bar sg-bar-thin sg-indent" style={{ width: `${46 - k * 8}%` }} />
                ))}
              </div>
            ))}
          </div>
          <div className="sg-pane sg-until" style={span(5.4, 7.4)}>
            <small className="sg-note">A pooled index per topic, each compared with its own usual level</small>
            {["Hacker News", "Wikipedia page views", "Bluesky", "Hugging Face", "Lobsters"].map((s, i) => (
              <div key={s} className="sg-trend sg-in" style={at(5.5 + i * 0.12)}>
                {s}
              </div>
            ))}
          </div>
          <div className="sg-pane sg-in" style={at(7.4)}>
            <FeedRows />
          </div>
        </div>
      </div>
      <div className="sg-side sg-wide sg-in" style={at(0.6)}>
        <b>Sources</b>
        {FEED_ROWS.map((s) => (
          <div key={s}>{s}</div>
        ))}
        <b>Your interests</b>
        <small>A vocabulary learned from the data, shown with where each word came from, and removable.</small>
      </div>
    </div>
  );
}

/* ==== keyhints: no screenshot; a sketch from work-data phrases only ===== */
const WHICH = [
  "Snap",
  "Tile",
  "Swap",
  "Resize",
  "Move between displays",
  "Four layouts to cycle through",
  "Undo for the last 20 window changes",
  "Keys for the app you are in",
];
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
      <Keys keys={["Alt", "Q"]} label="which-key" d={0.4} e={1.3} />
      <div className="sg-which sg-until" style={span(0.9, 3.4)}>
        <small>Lists the next keys</small>
        {WHICH.map((a, i) => (
          <div key={a} className="sg-in" style={at(1.0 + i * 0.08)}>
            › {a}
          </div>
        ))}
      </div>
      <Keys keys={["Tile"]} d={3.4} e={4.3} />
      <Keys keys={["Cycle"]} d={4.9} e={5.8} />
      <Keys keys={["Undo"]} d={6.4} e={7.3} />
      <div className="sg-caption sg-in" style={at(7.6)}>
        Nothing moves on its own: windows change only when you press a key.
      </div>
    </div>
  );
}

/* ==== Family dashboard: private data; a sketch of what it has =========== */
const FAMILY_TILES = ["Monthly budgets per category", "Spending history", "Entries by member", "Recurring-cost detection"];
function FamilyTiles({ d }: { d?: number }) {
  return (
    <>
      {FAMILY_TILES.map((t, i) => (
        <div key={t} className={`sg-tile ${d !== undefined ? "sg-pop" : ""}`} style={d !== undefined ? at(d + i * 0.18) : undefined}>
          <small>{t}</small>
          {t === "Recurring-cost detection" && <small className="sg-note">From six months of ledger history</small>}
          <div className="sg-cols">
            {[0, 1, 2, 3, 4, 5].map((k) => (
              <span
                key={k}
                className={d !== undefined ? "sg-rise" : ""}
                style={{ ...(d !== undefined ? at(d + 0.4 + i * 0.18 + k * 0.06) : {}), "--h": `${30 + ((k * 37 + i * 23) % 60)}%` } as CSSProperties}
              />
            ))}
          </div>
        </div>
      ))}
    </>
  );
}
function Family() {
  return (
    <div className="sg-dash">
      <Sketch>Sketch · real household data stays private</Sketch>
      <div className="sg-dash-top sg-in" style={at(0.2)}>
        <b>N2S family dashboard</b>
        <States
          steps={[
            [0.2, <span key="a" className="sg-chip">Cloudflare Access…</span>],
            [1.2, <span key="b" className="sg-chip sg-chip-ok">✓ Cloudflare Access</span>],
          ]}
        />
        <span className="sg-chip sg-wide">admin · viewer</span>
      </div>
      <div className="sg-dash-nav sg-in" style={at(0.5)}>
        <States steps={[[0.5, <b key="a">Budget</b>], [5.2, "Budget"], [7.6, <b key="b">Budget</b>]]} />
        <States steps={[[0.5, "News"], [5.2, <b key="a">News</b>], [7.6, "News"]]} />
      </div>
      <div className="sg-dash-body">
        <div className="sg-pane sg-tiles sg-until" style={span(1.0, 5.2)}>
          <FamilyTiles d={1.0} />
        </div>
        <div className="sg-pane sg-news sg-until" style={span(5.2, 7.6)}>
          <small className="sg-note">Fetches RSS and Google News searches, parses them on the server and pulls each article’s preview image</small>
          {[0, 1, 2].map((i) => (
            <div key={i} className="sg-news-row sg-in" style={at(5.3 + i * 0.2)}>
              <span className="sg-thumb" />
              <span>
                <span className="sg-bar" style={{ width: `${70 - i * 9}%` }} />
                <span className="sg-bar sg-bar-thin" style={{ width: `${44 - i * 5}%` }} />
              </span>
            </div>
          ))}
        </div>
        <div className="sg-pane sg-tiles sg-in" style={at(7.6)}>
          <FamilyTiles />
        </div>
      </div>
    </div>
  );
}

/* ==== Fallback: the screenshot ========================================== */
function Fallback({ project }: { project: Project }) {
  if (!project.shot) return <div className="sg-name">{project.title}</div>;
  return (
    <div className="sg-shot">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={project.shot.src} alt="" />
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
