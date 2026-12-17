import type { Metadata } from "next";
import Link from "next/link";
import { STATUS_LABEL } from "@/lib/content";
import { PRINCIPLES, SITE } from "@/lib/site";
import { SplitHeading } from "../../../motion/split-heading";
import { FigRun } from "../fig-run";
import { CalmHeader, FooterPlaceholder, Label, PUBLIC } from "../parts";

export const metadata: Metadata = { title: "A · Calm" };

const AXA = PUBLIC.find((w) => w.slug === "axa");
// Real project names from the registry, as the mock's session rows.
const ROWS = ["launches", "feed", "morning-brief"];

/**
 * A — Linear-style. A still product figure carries the hero: a mock AXA
 * run panel, "Fig. 01", labelled illustrative. Its one moment is the
 * status tick-over (fig-run.tsx). Below, the projects as a clean list.
 */
export default function CalmA() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <CalmHeader links={[["#work", "Work"], ["#studio", "Studio"], ["#contact", "Contact"]]} />

      <section className="grid gap-14 pt-20 pb-28 md:grid-cols-[1.05fr_1fr] md:items-end md:gap-16 md:pt-32 md:pb-40">
        <div>
          <SplitHeading
            as="h1"
            variant="letters"
            text={SITE.positioning.replace("'", "’")}
            className="font-display text-5xl leading-[1.02] md:text-[clamp(3.25rem,5.4vw,5.5rem)]"
          />
          <p className="mt-8 max-w-md leading-relaxed text-muted md:text-lg">
            Development-led, end to end. We take the problem from the first conversation to the thing that runs.
          </p>
          <p className="mt-10 flex flex-wrap gap-6 font-mono text-xs tracking-[0.2em] uppercase">
            <a href={`mailto:${SITE.email}`} className="underline decoration-current/30 underline-offset-4 hover:decoration-current">
              Start a conversation
            </a>
            <Link href="/studio" className="text-muted hover:text-current">
              How we work →
            </Link>
          </p>
        </div>
        <figure>
          <FigRun rows={ROWS} />
          <figcaption className="mt-4 flex gap-3 text-sm leading-relaxed text-muted">
            <span className="shrink-0 font-mono text-xs tracking-[0.2em] text-current uppercase">Fig. 01</span>
            <span>
              {AXA?.title} — {AXA?.summary} <span className="font-mono text-xs">(illustrative)</span>
            </span>
          </figcaption>
        </figure>
      </section>

      <section id="work" className="scroll-mt-6 border-t border-current/15 py-24 md:py-32">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-3xl md:text-4xl">Selected work</h2>
          <Link href="/work" className="font-mono text-xs tracking-[0.2em] text-muted uppercase hover:text-current">
            All work →
          </Link>
        </div>
        <ul className="mt-12 border-t border-current/15">
          {PUBLIC.map((w) => (
            <li key={w.slug} className="border-b border-current/15">
              <Link
                href={`/work/${w.slug}`}
                className="calm-row grid gap-2 py-6 md:grid-cols-[14rem_1fr_9rem_4rem] md:items-baseline md:gap-8"
              >
                <span className="text-lg font-medium">{w.title}</span>
                <span className="text-sm leading-relaxed text-muted">{w.summary}</span>
                <span className="font-mono text-xs tracking-[0.1em] text-muted uppercase">{STATUS_LABEL[w.status]}</span>
                <span className="font-mono text-xs text-muted md:text-right">{w.year}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section id="studio" className="scroll-mt-6 grid gap-10 border-t border-current/15 py-24 md:grid-cols-[14rem_1fr] md:gap-8 md:py-32">
        <Label>What we&rsquo;re for</Label>
        <div>
          <h2 className="font-display max-w-3xl text-3xl leading-[1.12] md:text-5xl">
            Most businesses can describe the problem precisely and cannot buy the answer. That gap is the work.
          </h2>
          <p className="mt-10 max-w-md leading-relaxed text-muted">{PRINCIPLES[0].body}</p>
        </div>
      </section>

      <section id="contact" className="scroll-mt-6 grid gap-10 border-t border-current/15 py-24 md:grid-cols-[14rem_1fr] md:gap-8 md:py-32">
        <Label>Contact</Label>
        <div>
          <h2 className="font-display text-4xl md:text-6xl">Tell us what isn&rsquo;t working.</h2>
          <a href={`mailto:${SITE.email}`} className="mt-8 inline-block text-xl break-all underline decoration-current/30 underline-offset-4 hover:decoration-current md:text-2xl">
            {SITE.email}
          </a>
        </div>
      </section>
      <FooterPlaceholder />
    </div>
  );
}
