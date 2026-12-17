import { AxaSim } from "./axa-sim";
import { Frame } from "./frame";
import { work } from "./registry";

/** (a) + (b) — AXA. Facts: lib/work-data.ts. */
export function AxaExplainer() {
  const w = work("axa");
  const d = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  return (
    <Frame
      slug="axa"
      facts={[
        ["The problem", w.problem],
        [d("Done").title, d("Done").body],
        [d("one-way").title, d("one-way").body],
        [d("Review").title, d("Review").body],
      ]}
    >
      <AxaSim />
    </Frame>
  );
}
