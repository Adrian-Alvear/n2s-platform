import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, ViewTransition } from "react";
import { HoverPreview } from "../hover-preview";
import { titleName } from "../iris-data";
import { PROJECTS } from "../projects";

/**
 * Concept 3 (round 8, rough): the SENTENCE MENU. One paragraph of project
 * names with neutral joiners only (no bio, no claims). Hover a name: the
 * rest dims and a floating preview shows its screenshot (or its summary when
 * there is none); click morphs into /motion/[slug].
 */
export const metadata: Metadata = { title: "Sentence · Motion" };

export default function SentenceMenu() {
  const last = PROJECTS.length - 1;
  return (
    <section className="flex min-h-[80vh] items-center pt-28">
      <p className="mo-dim font-display text-4xl leading-[1.15] tracking-[-0.02em] md:text-7xl">
        <span className="text-muted">Projects: </span>
        {PROJECTS.map((p, i) => (
          <Fragment key={p.slug}>
            <ViewTransition name={titleName(p.slug)} share="morph" default="none">
              <Link
                href={`/motion/${p.slug}`}
                data-preview={p.slug}
                data-cursor-label={p.title}
                className="inline-block underline decoration-current/25 decoration-2 underline-offset-[0.15em]"
              >
                {p.title}
              </Link>
            </ViewTransition>
            <span className="text-muted">{i < last - 1 ? ", " : i === last - 1 ? " and " : "."}</span>
          </Fragment>
        ))}
      </p>
      <HoverPreview projects={PROJECTS} />
    </section>
  );
}
