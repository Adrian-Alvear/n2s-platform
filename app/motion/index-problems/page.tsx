import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { HoverPreview } from "../hover-preview";
import { titleName } from "../iris-data";
import { PROJECTS } from "../projects";

/**
 * Concept 1 (round 8, rough): the PROBLEM INDEX. Each row is a project's own
 * `problem`, first sentence only, numbered. Hover shows the screenshot in a
 * cursor-following iris and the K1 cursor shows the name; click morphs into
 * /motion/[slug]. Text only from lib/work-data.ts.
 *
 * Round 8 verdict: DROPPED. The page stays for reference, off the lab nav.
 */
export const metadata: Metadata = { title: "Problem index · Motion" };

export default function ProblemIndex() {
  return (
    <section className="pt-28">
      <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
        01–{String(PROJECTS.length).padStart(2, "0")}
      </p>
      <ol className="mo-dim mt-10 border-t border-current/15">
        {PROJECTS.map((p, i) => (
          <li key={p.slug} className="border-b border-current/15">
            <Link
              href={`/motion/${p.slug}`}
              data-preview={p.slug}
              data-cursor-label={p.title}
              className="grid grid-cols-[3.5rem_1fr] gap-x-6 py-8 md:grid-cols-[5rem_1fr_12rem]"
            >
              <span className="font-mono text-sm text-muted">{String(i + 1).padStart(2, "0")}</span>
              <span className="font-display text-2xl leading-snug tracking-[-0.01em] text-balance md:text-4xl">
                {p.problemLead}
              </span>
              <ViewTransition name={titleName(p.slug)} share="morph" default="none">
                <span className="col-start-2 mt-3 w-fit font-mono text-xs tracking-[0.2em] text-muted uppercase md:col-start-3 md:mt-2 md:justify-self-end">
                  {p.title}
                </span>
              </ViewTransition>
            </Link>
          </li>
        ))}
      </ol>
      <HoverPreview projects={PROJECTS} />
    </section>
  );
}
