import type { Metadata } from "next";
import { SplitHeading } from "./split-heading";
import "./lab.css";

/** Motion test bench. Not linked, not indexed, not in the sitemap. */
export const metadata: Metadata = {
  title: "Lab",
  robots: { index: false, follow: false },
};

// Copy is lifted verbatim from the home page.
const LINES = [
  "A software studio for problems that don’t have a product yet.",
  "Most businesses can describe the problem precisely and cannot buy the answer.",
  "Judgment × execution",
  "Tell us what isn’t working.",
];

const VARIANTS = [
  { id: "V1", variant: "letters", note: "Per letter: rises 0.6em with a slight rotate, short stagger." },
  { id: "V2", variant: "words", note: "Per word: slides up from behind a clipped line." },
  { id: "V3", variant: "focus", note: "Per letter, centre out: settles from 1.6× scale (a blur-in feel, no filter)." },
] as const;

export default function LabPage() {
  return (
    <main className="mx-auto max-w-5xl px-6 pb-[40vh]">
      <header className="flex min-h-[60vh] flex-col justify-end pb-16">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Lab · headline entrances · scroll down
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
    </main>
  );
}
