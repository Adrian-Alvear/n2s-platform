import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { WORK } from "@/lib/work-data";
import { morphName, titleName } from "../iris-data";
import { PROJECTS } from "../projects";

/**
 * The detail end of the morph (round 7), for every public project (round 8).
 * Lab only: noindex (from ../layout.tsx), not in the sitemap, real data only
 * from lib/work-data.ts. Projects with no screenshot in their repo show a
 * marked placeholder, not an invented image.
 */
export function generateStaticParams() {
  return PROJECTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  return { title: p ? `${p.title} · Motion` : "Motion" };
}

export default async function MotionWorkPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = PROJECTS.find((i) => i.slug === slug);
  const work = WORK.find((w) => w.slug === slug);
  if (!p || !work) notFound();

  return (
    <article className="pt-28">
      <Link
        href="/motion#r1"
        transitionTypes={["nav-back"]}
        className="font-mono text-xs tracking-[0.2em] text-muted uppercase hover:text-current"
      >
        ← Back to the cards
      </Link>
      <ViewTransition name={titleName(slug)} share="morph" default="none">
        <h1 className="font-display mt-10 w-fit text-5xl tracking-[-0.02em] md:text-7xl">{p.title}</h1>
      </ViewTransition>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">{p.summary}</p>
      <ViewTransition name={morphName(slug)} share="morph" default="none">
        <figure className="mt-12 aspect-[4/3] overflow-hidden rounded-xl border border-current/15">
          {p.shot ? (
            /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
            <img
              src={p.shot.src}
              alt={p.shot.alt}
              width={p.shot.width}
              height={p.shot.height}
              decoding="async"
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="grid h-full place-items-center font-mono text-xs tracking-[0.2em] text-muted uppercase">
              [placeholder — no screenshot in this project&rsquo;s repo]
            </div>
          )}
        </figure>
      </ViewTransition>
      {p.shot?.caption && <p className="mt-3 text-sm text-muted">{p.shot.caption}</p>}
      <p className="mt-12 max-w-2xl leading-relaxed">{work.problem}</p>
      <p className="mt-8">
        <Link href={`/work/${slug}`} className="underline underline-offset-4">
          The full case study
        </Link>
      </p>
    </article>
  );
}
