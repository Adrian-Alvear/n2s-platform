import Link from "next/link";
import { Frame } from "./frame";
import { Trajectory } from "./launch-fig";
import { work } from "./registry";

/**
 * (f) — Launches, after Bartosz Ciechanowski: prose and small figures that
 * build on each other — the reconstructed curve, then the official event
 * times on it, then staging and the booster's return. Prose quoted from
 * lib/work-data.ts. The 3D story isn't deployed, so the closing button
 * opens its case study instead (marked).
 */
export function LaunchesExplainer() {
  const w = work("launches");
  const dec = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  return (
    <Frame
      slug="launches"
      facts={[
        ["The problem", w.problem],
        [dec("telemetry").title, dec("telemetry").body],
        [dec("Estimates").title, dec("Estimates").body],
        ["Data", w.howItWorks[0]!],
      ]}
    >
      <div className="mx-auto max-w-3xl space-y-10">
        <p className="text-lg leading-relaxed">{w.howItWorks[1]}</p>
        <Trajectory layers={1} label="Figure 1 · the reconstructed ascent" />
        <p className="text-lg leading-relaxed">{w.built[2]}</p>
        <Trajectory layers={2} label="Figure 2 · official event times on the curve" />
        <p className="text-lg leading-relaxed">{w.built[1]}</p>
        <Trajectory layers={3} label="Figure 3 · staging, and the booster’s return" />
        <div className="flex flex-wrap items-center gap-4 border-t border-current/15 pt-8">
          <Link href="/work/launches" className="ideas-btn">
            Open the 3D story →
          </Link>
          <p className="text-xs text-muted">
            [placeholder: the 3D story isn’t deployed yet — this opens its case study]
          </p>
        </div>
      </div>
    </Frame>
  );
}
