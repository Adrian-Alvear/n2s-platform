import { BriefSteps, type BriefStep } from "./brief-steps";
import { Frame } from "./frame";
import { work } from "./registry";

/** (d) — Morning Brief. Captions quoted from lib/work-data.ts. */
export function BriefExplainer() {
  const w = work("morning-brief");
  const steps: BriefStep[] = [
    { name: "Sources", text: w.howItWorks[1]! },
    { name: "Summarise", text: `${w.howItWorks[2]} ${w.built[1]}` },
    { name: "Format", text: w.howItWorks[3]! },
    { name: "Send", text: w.built[2]! },
  ];
  const dec = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  return (
    <Frame
      slug="morning-brief"
      facts={[
        ["The problem", w.problem],
        ["When it runs", w.howItWorks[0]!],
        [dec("Telegram").title, dec("Telegram").body],
        [dec("AXA").title, dec("AXA").body],
      ]}
    >
      <BriefSteps steps={steps} />
    </Frame>
  );
}
