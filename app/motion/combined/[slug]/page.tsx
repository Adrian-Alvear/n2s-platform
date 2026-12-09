import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { WORK } from "@/lib/work-data";
import { morphName, titleName } from "../../iris-data";
import { lookFor } from "../../project-looks";
import { PROJECTS } from "../../projects";
import { SculptureStage } from "../../sculpture-section";

/**
 * Round 9 concept A: a project page whose hero is its sculpture (the bench's
 * lazy single canvas, loaded at a scroll pause, materials pre-warmed). The
 * floating preview from the sentence morphs into the hero box. Text only
 * from lib/work-data.ts.
 */
export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  return { title: p ? `${p.title} · Combined · Motion` : "Motion" };
}

export default async function CombinedProject({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  const work = WORK.find((w) => w.slug === slug);
  if (!p || !work) notFound();
  const look = lookFor(slug);

  return (
    <article className="pt-28">
      <Link
        href="/motion/combined"
        transitionTypes={["nav-back"]}
        className="font-mono text-xs tracking-[0.2em] text-muted uppercase hover:text-current"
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
      <p className="mt-16 max-w-2xl leading-relaxed">{work.problem}</p>
      <p className="mt-8">
        <Link href={`/work/${slug}`} className="underline underline-offset-4">
          The full case study
        </Link>
      </p>
    </article>
  );
}
