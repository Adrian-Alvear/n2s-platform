import type { Metadata } from "next";
import { STATUS_LABEL } from "@/lib/content";
import { ABOUT } from "@/lib/about";
import { PRINCIPLES, SERVICES, SITE } from "@/lib/site";
import { SplitHeading } from "../../../motion/split-heading";
import { CalmHeader, FooterPlaceholder, Label, PUBLIC } from "../parts";
import { Shelf, type ShelfItem } from "./shelf";

export const metadata: Metadata = { title: "B · Calm" };

const ITEMS: ShelfItem[] = PUBLIC.map((w) => ({
  slug: w.slug,
  title: w.title,
  summary: w.summary,
  year: w.year,
  status: STATUS_LABEL[w.status],
  statusNote: w.statusNote,
  problem: w.problem,
  built: w.built,
  stack: w.stack,
}));

/**
 * B — Stripe Press-style: editorial and keyboard-driven. The headline (V1
 * rise), then the projects one at a time (shelf.tsx), then the studio and
 * contact set as an editorial two-column spread. Its one moment is the
 * [+] expand.
 */
export default function CalmB() {
  return (
    <div className="mx-auto max-w-6xl px-6">
      <CalmHeader links={[["#work", "Work"], ["#studio", "Studio"], ["#contact", "Contact"]]} />

      <section className="pt-20 pb-24 md:pt-32 md:pb-32">
        <SplitHeading
          as="h1"
          variant="letters"
          text={SITE.positioning.replace("'", "’")}
          className="font-display max-w-4xl text-5xl leading-[1.02] md:text-7xl"
        />
      </section>

      <section id="work" aria-label="Work" className="scroll-mt-6 border-t border-current/15 pt-8 pb-24 md:pb-32">
        <Shelf items={ITEMS} />
      </section>

      <section id="studio" className="scroll-mt-6 grid gap-12 border-t border-current/15 py-24 md:grid-cols-2 md:gap-16 md:py-32">
        <div>
          <Label>What we&rsquo;re for</Label>
          <h2 className="font-display mt-8 text-3xl leading-[1.12] md:text-4xl">
            Most businesses can describe the problem precisely and cannot buy the answer. That gap is the work.
          </h2>
          <p className="mt-8 leading-relaxed text-muted">{PRINCIPLES[0].body}</p>
          <p className="mt-6 font-mono text-xs tracking-[0.2em] uppercase">{ABOUT.name} · Founder</p>
        </div>
        <dl className="divide-y divide-current/15 border-y border-current/15">
          {SERVICES.map((s) => (
            <div key={s.title} className="grid gap-1 py-5 md:grid-cols-[9rem_1fr] md:gap-6">
              <dt className="font-medium">{s.title}</dt>
              <dd className="text-sm leading-relaxed text-muted">{s.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="contact" className="scroll-mt-6 border-t border-current/15 py-24 md:py-32">
        <h2 className="font-display text-4xl md:text-6xl">Tell us what isn&rsquo;t working.</h2>
        <a href={`mailto:${SITE.email}`} className="mt-8 inline-block text-xl break-all underline decoration-current/30 underline-offset-4 hover:decoration-current md:text-2xl">
          {SITE.email}
        </a>
      </section>
      <FooterPlaceholder />
    </div>
  );
}
