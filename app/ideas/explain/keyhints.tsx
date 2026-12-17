import { Frame } from "./frame";
import { KeyDrag, type Stage } from "./key-drag";
import { work } from "./registry";

/** (g) — keyhints. Stage texts quoted from lib/work-data.ts. */
export function KeyhintsExplainer() {
  const w = work("keyhints");
  const dec = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  const stages: Stage[] = [
    { name: "Key", shows: "Alt+Q", text: w.built[0]! },
    { name: "Layer", shows: "A menu page", text: w.howItWorks[0]! },
    { name: "Rule", shows: "[placeholder: next key] → entry", text: `${dec("Nothing").title}. ${dec("Nothing").body}` },
    { name: "Action", shows: "Snap the window", text: `${w.built[1]} ${w.howItWorks[1]}` },
  ];
  return (
    <Frame
      slug="keyhints"
      facts={[
        ["The problem", w.problem],
        [dec("Three").title, dec("Three").body],
        ["Undo", w.built[2]!],
        ["Alt and Firefox", w.howItWorks[2]!],
      ]}
    >
      <KeyDrag stages={stages} />
    </Frame>
  );
}
