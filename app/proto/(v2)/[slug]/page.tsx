import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { WORK } from "@/lib/work-data";
import { morphName, titleName } from "../../../motion/iris-data";
import { lookFor } from "../../../motion/project-looks";
import { PROJECTS } from "../../../motion/projects";
import { SculptureStage } from "../../../motion/sculpture-section";
import { IrisShot } from "../iris-shot";
import { Sweep } from "../sweep";

/**
 * A project page (the Combined detail, round 9): the sentence menu's floating
 * preview morphs into the hero box, which holds the project's sculpture, the
 * only canvas on the page. On arrival the name sweeps once across the text
 * block below (K3: only during the transition, never over an image), and the
 * screenshot opens with the R1 iris. Text only from lib/work-data.ts.
 */
export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  return { title: p ? `${p.title} · Prototype` : "Prototype" };
}

export default async function ProtoProject({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  const work = WORK.find((w) => w.slug === slug);
  if (!p || !work) notFound();
  const look = lookFor(slug);

  return (
    <article className="pt-28 pb-32">
      <Link
        href="/proto#work"
        transitionTypes={["nav-back"]}
        className="pr-ul font-mono text-xs tracking-[0.2em] text-muted uppercase hover:text-current"
      >
        ← All projects
      </Link>
      <div className="mt-8 grid items-center gap-8 md:grid-cols-[1fr_1.1fr]">
        <div>
          <ViewTransition name={titleName(slug)} share="morph" default="none">
            <h1 className="font-display w-fit text-5xl tracking-[-0.02em] md:text-7xl">{p.title}</h1>
          </ViewTransition>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">{p.summary}</p>
        </div>
        <ViewTransition name={morphName(slug)} share="morph" default="none">
          <div className="overflow-hidden rounded-xl">
            <SculptureStage shape={look.shape} finish={look.finish} className="h-[55vh] min-h-[340px]" />
          </div>
        </ViewTransition>
      </div>

      <Sweep text={p.title}>
        <p className="max-w-2xl text-lg leading-relaxed">{work.problem}</p>
      </Sweep>

      {p.shot && <IrisShot shot={p.shot} title={p.title} />}

      <p className="mt-16">
        <Link href={`/work/${slug}`} className="pr-ul underline underline-offset-4">
          The full case study
        </Link>
      </p>
    </article>
  );
}
