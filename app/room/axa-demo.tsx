/**
 * Living monitor: what the screen shows in the wide view. A terminal in the
 * style of AXA's control screen, looping on CSS alone (opacity and
 * transform), so it costs no WebGL frames. Everything in it is FICTIONAL —
 * invented session names and events — and it says so on the screen. The
 * real project list replaces it once the camera faces the monitor.
 */
const SESSIONS: [string, "WORKING" | "NEEDS YOU" | "DONE", string][] = [
  ["alpha", "WORKING", "reading the instruction"],
  ["beta", "NEEDS YOU", "run the test suite?"],
  ["gamma", "WORKING", "typecheck · lint"],
  ["delta", "DONE", "updated the readme"],
];
const LOG = [
  "alpha  start goal (demo)",
  "gamma  searched TODO",
  "beta   asks: run the test suite?",
  "alpha  helper finished",
  "delta  finished: updated the readme",
  "gamma  verify gate · npm test",
  "alpha  reading src/app.tsx",
  "gamma  verify gate passed",
];

export function AxaDemo() {
  return (
    <div className="axa-demo" aria-hidden="true">
      <div className="axa-bar">
        <span>◆ AXA</span>
        <span className="axa-tag">DEMO · fictional sessions</span>
        <span className="axa-dim">4 sessions</span>
      </div>
      <div className="axa-cols">
        <div className="axa-box">
          <p className="axa-head">LIVE</p>
          {SESSIONS.map(([name, state, what], i) => (
            <div key={name} className="axa-row">
              <span className="axa-name">{name}</span>
              <span className="axa-meter" style={{ ["--i" as string]: i }}>
                <i />
              </span>
              <span className={`axa-state axa-${state === "NEEDS YOU" ? "wait" : state.toLowerCase()}`}>{state}</span>
              <span className="axa-what">{what}</span>
            </div>
          ))}
        </div>
        <div className="axa-box">
          <p className="axa-head">LOG</p>
          {LOG.map((line, i) => (
            <p key={i} className="axa-log" style={{ ["--i" as string]: i }}>
              <span className="axa-dim">00:0{i}</span> {line}
            </p>
          ))}
          <p className="axa-prompt">
            › <span className="axa-caret" />
          </p>
        </div>
      </div>
    </div>
  );
}
