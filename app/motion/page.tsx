import type { Metadata } from "next";
import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { IrisCards, type IrisItem } from "./iris-cards";
import { ReplayButton, SplitHeading } from "./split-heading";
import "./motion.css";

/** Motion test bench. Not linked, not indexed, not in the sitemap. */
export const metadata: Metadata = {
  title: "Motion",
  robots: { index: false, follow: false },
};

// Copy is lifted verbatim from the home page.
const LINES = [
  "A software studio for problems that don’t have a product yet.",
  "Tell us what isn’t working.",
];

// Round 1 verdict (Adrian): V1 (letters rise) and V2 (words slide up) are
// kept; V3 (centre-out scale) was dropped.
const VARIANTS = [
  { id: "V1", variant: "letters", note: "Per letter: rises 0.6em with a slight rotate, short stagger." },
  { id: "V2", variant: "words", note: "Per word: slides up from behind a clipped line." },
] as const;

// Round 2: the first three public projects that have a real screenshot.
const IRIS: IrisItem[] = publicWork(WORK)
  .filter((w) => w.shots.length > 0)
  .slice(0, 3)
  .map((w) => {
    const shot = w.shots[0]!;
    return { slug: w.slug, title: w.title, summary: w.summary, ...shot };
  });

const IRIS_VARIANTS = [
  { id: "R1", variant: "cursor", note: "Iris opens from the cursor point and closes back into it." },
  { id: "R2", variant: "centre", note: "Iris opens from the centre; the image settles from 1.1× to 1×." },
] as const;

export default function MotionPage() {
  return (
    <main className="mo-bench mx-auto max-w-5xl px-6 pb-[40vh]">
      <header className="flex min-h-[60vh] flex-col justify-end pb-16">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Motion · headline entrances · scroll down
        </p>
      </header>
      {VARIANTS.map((v) => (
        <section key={v.id} className="border-t border-white/10 py-24">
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
      {IRIS_VARIANTS.map((v) => (
        <section key={v.id} className="border-t border-white/10 py-24">
          <p className="mb-10 font-mono text-xs tracking-[0.2em] text-muted uppercase">
            {v.id} — {v.note} Hover or tab to a card.
          </p>
          <IrisCards items={IRIS} variant={v.variant} />
        </section>
      ))}
      <ReplayButton />
    </main>
  );
}
