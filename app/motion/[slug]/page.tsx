import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ViewTransition } from "react";
import { WORK } from "@/lib/work-data";
import { IRIS, morphName, titleName } from "../iris-data";

/**
 * Round 7 — the detail end of the card → page morph. Lab only: noindex
 * (inherited from ../layout.tsx), not in the sitemap, real data only from
 * lib/work-data.ts. The hero and title share view-transition names with the
 * R1 card, so the card grows into the hero; the back link (a new navigation,
 * since browser Back never animates) morphs it home again.
 */
export function generateStaticParams() {
  return IRIS.map((w) => ({ slug: w.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const w = IRIS.find((i) => i.slug === slug);
  return { title: w ? `${w.title} · Motion` : "Motion" };
}

export default async function MotionWorkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const item = IRIS.find((i) => i.slug === slug);
  const work = WORK.find((w) => w.slug === slug);
  if (!item || !work) notFound();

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
        <h1 className="font-display mt-10 w-fit text-5xl tracking-[-0.02em] md:text-7xl">
          {item.title}
        </h1>
      </ViewTransition>
      <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted">
        {work.summary}
      </p>
      <ViewTransition name={morphName(slug)} share="morph" default="none">
        <figure className="mt-12 aspect-[4/3] overflow-hidden rounded-xl border border-current/15">
          {/* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */}
          <img
            src={item.src}
            alt={item.alt}
            width={item.width}
            height={item.height}
            decoding="async"
            className="h-full w-full object-cover object-top"
          />
        </figure>
      </ViewTransition>
      {work.shots[0]?.caption && (
        <p className="mt-3 text-sm text-muted">{work.shots[0]?.caption}</p>
      )}
      <p className="mt-12 max-w-2xl leading-relaxed">{work.problem}</p>
      <p className="mt-8">
        <Link href={`/work/${slug}`} className="underline underline-offset-4">
          The full case study
        </Link>
      </p>
    </article>
  );
}
