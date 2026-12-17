import Link from "next/link";
import { ABOUT } from "@/lib/about";
import { PRINCIPLES, SITE } from "@/lib/site";
import { PROJECTS } from "../../motion/projects";
import { SentenceMenu } from "../../motion/sentence-menu";
import { SplitHeading } from "../../motion/split-heading";
import { HeroSculpture } from "./world";

/**
 * The homepage prototype (shell: ./layout.tsx). Four sections: hero with the
 * one sculpture on the page, the projects as the sentence menu (Combined:
 * a name morphs into /proto/<slug>), a short studio line, contact.
 *
 * v2: the sections are the travelling sculpture's stops ([data-station]).
 *
 * Copy is lifted verbatim from the live site (app/(site)/page.tsx,
 * lib/site.ts, lib/about.ts) and lib/work-data.ts; nothing is written fresh.
 */
export default function ProtoHome() {
  return (
    <>
      {/* 1 — HERO. V1 letters rise; the sculpture loads at a scroll pause. */}
      <section data-station="hero" className="grid min-h-[100svh] items-center gap-6 pt-24 pb-12 md:grid-cols-[1.15fr_1fr] md:gap-10">
        <div>
          <SplitHeading
            as="h1"
            variant="letters"
            text={SITE.positioning.replace("'", "’")}
            className="font-display text-5xl leading-[1.02] md:text-[clamp(3.5rem,6.4vw,6.5rem)]"
          />
          <p className="pr-rise mt-8 max-w-md text-base leading-relaxed text-muted md:text-lg">
            Development-led, end to end. We take the problem from the first
            conversation to the thing that runs.
          </p>
          <div className="pr-rise pr-d2 mt-10 flex flex-wrap items-center gap-3 font-mono text-xs tracking-[0.2em] uppercase">
            <a href={`mailto:${SITE.email}`} data-magnetic className="mo-switch pr-press rounded-full px-5 py-3">
              Start a conversation
            </a>
            <a href="#studio" data-magnetic className="pr-ul px-3 py-3 text-muted hover:text-current">
              How we work →
            </a>
          </div>
        </div>
        <HeroSculpture />
      </section>

      {/* 2 — THE PROJECTS. The sentence menu brings its own section. */}
      <div id="work" data-station="work" className="scroll-mt-10 border-t border-current/15">
        <p className="pt-16 font-mono text-xs tracking-[0.2em] text-muted uppercase">Selected work</p>
        <SentenceMenu projects={PROJECTS} base="/proto" />
      </div>

      {/* 3 — STUDIO. V2 words slide up. */}
      <section id="studio" data-station="studio" className="scroll-mt-10 border-t border-current/15 py-28 md:py-40">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">What we&rsquo;re for</p>
        <SplitHeading
          variant="words"
          text="Most businesses can describe the problem precisely and cannot buy the answer. That gap is the work."
          className="font-display mt-10 max-w-4xl text-4xl leading-[1.08] md:text-6xl"
        />
        <div className="mt-16 grid gap-10 md:grid-cols-[1fr_1fr]">
          <p className="max-w-md leading-relaxed text-muted md:text-lg">{PRINCIPLES[0].body}</p>
          <p className="font-mono text-xs tracking-[0.2em] uppercase md:self-end md:justify-self-end">
            <Link href="/about" className="pr-ul hover:text-[var(--mo-accent)]">
              {ABOUT.name} · Founder
            </Link>
          </p>
        </div>
      </section>

      {/* 4 — CONTACT. */}
      <section id="contact" data-station="contact" className="scroll-mt-10 border-t border-current/15 pt-28 pb-24 md:pt-40">
        <SplitHeading
          variant="words"
          text="Tell us what isn’t working."
          className="font-display text-5xl leading-[1.02] md:text-8xl"
        />
        <a
          href={`mailto:${SITE.email}`}
          className="pr-ul mt-10 inline-block text-2xl break-all underline decoration-current/25 decoration-2 underline-offset-[0.2em] hover:decoration-current sm:text-3xl"
        >
          {SITE.email}
        </a>
        <p className="mt-24 font-mono text-xs tracking-[0.2em] text-muted uppercase">
          [placeholder — footer]
        </p>
      </section>
    </>
  );
}
