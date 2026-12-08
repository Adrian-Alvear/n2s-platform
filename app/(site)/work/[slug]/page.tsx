import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { findWork, publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { StatusBadge } from "@/components/work/work-card";

export const dynamicParams = false;

export function generateStaticParams() {
  return publicWork(WORK).map((w) => ({ slug: w.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const work = findWork(slug, WORK);
  if (!work) return { title: "Not found" };
  return {
    title: work.title,
    description: work.summary,
    alternates: { canonical: `/work/${work.slug}` },
    openGraph: { title: `${work.title} — N2S`, description: work.summary, type: "article" },
  };
}

/*
 * One case study. RESTYLE LATER: plain and functional on purpose; every
 * section is driven by the record in lib/work-data.ts and is skipped when its
 * field is empty.
 */
export default async function WorkPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const work = findWork(slug, WORK);
  if (!work) notFound();

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <Link href="/work" className="n2s-link font-mono text-xs tracking-wide text-muted uppercase hover:text-foreground">
        ← All work
      </Link>

      <h1 className="font-display mt-8 text-4xl sm:text-5xl">{work.title}</h1>
      <p className="mt-4 text-lg leading-relaxed text-balance">{work.summary}</p>

      <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted">
        <StatusBadge work={work} />
        <span className="tabular text-xs">{work.year}</span>
        {work.statusNote && <span>{work.statusNote}</span>}
      </div>

      {work.links.length > 0 && (
        <ul className="mt-6 flex flex-wrap gap-6">
          {work.links.map((l) => (
            <li key={l.href}>
              <a href={l.href} className="n2s-link font-mono text-xs tracking-wide uppercase" rel="noopener">
                {l.label} <span className="n2s-arrow">→</span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {/* Demo video: only once a real recording exists. No placeholder. */}
      {work.video && (
        <figure className="mt-12">
          <video
            src={work.video.src}
            poster={work.video.poster}
            controls
            preload="none"
            className="w-full rounded-2xl border border-rule"
          />
          {work.video.caption && <figcaption className="mt-2 text-xs text-muted">{work.video.caption}</figcaption>}
        </figure>
      )}

      <Section title="The problem">
        <p>{work.problem}</p>
      </Section>

      <Section title="What was built">
        <List items={work.built} />
      </Section>

      {work.shots.length > 0 && (
        <section className="mt-14" aria-label="Screenshots">
          <div className="space-y-10">
            {work.shots.map((s) => (
              <figure key={s.src}>
                <Image
                  src={s.src}
                  alt={s.alt}
                  width={s.width}
                  height={s.height}
                  unoptimized
                  className={
                    s.height > s.width
                      ? "mx-auto h-auto max-h-[80vh] w-auto rounded-2xl border border-rule"
                      : "h-auto w-full rounded-2xl border border-rule"
                  }
                />
                {s.caption && <figcaption className="mt-2 text-xs text-muted">{s.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </section>
      )}

      <Section title="How it works">
        <List items={work.howItWorks} />
      </Section>

      {work.decisions.length > 0 && (
        <Section title="Key decisions">
          <dl className="space-y-6">
            {work.decisions.map((d) => (
              <div key={d.title}>
                <dt className="font-display text-xl">{d.title}</dt>
                <dd className="mt-1 text-muted">{d.body}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      <Section title="Stack">
        <ul className="flex flex-wrap gap-2">
          {work.stack.map((t) => (
            <li key={t} className="rounded-full border border-rule px-3 py-1 font-mono text-xs">
              {t}
            </li>
          ))}
        </ul>
      </Section>

      {/* Outcome renders only when there is a real one. Never invented (§8). */}
      {work.outcome && (
        <Section title="Outcome">
          <p>{work.outcome}</p>
        </Section>
      )}
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{title}</h2>
      <div className="mt-5 text-sm leading-relaxed md:text-base">{children}</div>
    </section>
  );
}

function List({ items }: { items: string[] }) {
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item} className="flex gap-4">
          <span aria-hidden className="mt-[0.7em] h-px w-4 shrink-0 bg-accent" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
