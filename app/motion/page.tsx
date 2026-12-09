import { IrisCards } from "./iris-cards";
import { IRIS } from "./iris-data";
import { SculptureSection } from "./sculpture-section";
import { ReplayButton, SplitHeading } from "./split-heading";

/* Shell (noindex metadata, theme, cursor, styles): ./layout.tsx. */

// Copy is lifted verbatim from the home page.
const LINES = [
  "A software studio for problems that don’t have a product yet.",
  "Tell us what isn’t working.",
];

// Round 1 verdict (Adrian): V1 (letters rise) and V2 (words slide up) are
// kept; V3 (centre-out scale) was dropped.
const VARIANTS = [
  {
    id: "V1",
    variant: "letters",
    note: "Per letter: rises 0.6em with a slight rotate, short stagger.",
  },
  {
    id: "V2",
    variant: "words",
    note: "Per word: slides up from behind a clipped line.",
  },
] as const;

// Round 2 verdict (Adrian): R1 (iris grows from the cursor point) is kept;
// R2 (from the centre, image settling 1.1× → 1×) was dropped.
// Round 3 verdict: L1 + L2 kept as a Dark / Light pair, F1 grotesk headlines;
// L3 and F2 dropped (look-switch.tsx).

export default function MotionPage() {
  return (
    <>
      <header className="flex min-h-[60vh] flex-col justify-end pb-16">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Motion · headline entrances · scroll down
        </p>
      </header>
      {VARIANTS.map((v) => (
        <section key={v.id} className="border-t border-current/15 py-24">
          <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
            {v.id} — {v.note}
          </p>
          {LINES.map((line) => (
            <div key={line} className="flex min-h-[70vh] items-center">
              <SplitHeading
                text={line}
                variant={v.variant}
                className="font-display text-5xl leading-[1.05] tracking-[-0.02em] md:text-7xl"
              />
            </div>
          ))}
        </section>
      ))}
      <section
        id="r1"
        className="scroll-mt-24 border-t border-current/15 py-24"
      >
        <p className="mb-10 font-mono text-xs tracking-[0.2em] text-muted uppercase">
          R1 — Iris opens from the cursor point and closes back into it. Hover
          or tab to a card; click to morph into its page.
        </p>
        <IrisCards items={IRIS} />
      </section>
      <SculptureSection />
      <ReplayButton />
    </>
  );
}
