import Link from "next/link";
import { Fragment, ViewTransition } from "react";
import { HoverPreview } from "./hover-preview";
import { titleName } from "./iris-data";
import type { Project } from "./projects";

/**
 * The sentence menu (round 8 concept 3, kept): one paragraph of project names
 * with neutral joiners only. Hover a name: the rest dims and a preview
 * floats; click morphs into `${base}/<slug>`. Shared by /motion/sentence and
 * /motion/combined (round 9).
 */
export function SentenceMenu({ projects, base }: { projects: Project[]; base: string }) {
  const last = projects.length - 1;
  return (
    <section className="flex min-h-[80vh] items-center pt-28">
      <p className="mo-dim font-display text-4xl leading-[1.15] tracking-[-0.02em] md:text-7xl">
        <span className="text-muted">Projects: </span>
        {projects.map((p, i) => (
          <Fragment key={p.slug}>
            <ViewTransition name={titleName(p.slug)} share="morph" default="none">
              <Link
                href={`${base}/${p.slug}`}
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
      <HoverPreview projects={projects} />
    </section>
  );
}
