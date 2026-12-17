import Link from "next/link";
import { EXPLAINERS, work } from "./registry";

/**
 * The shared shell of every explainer: what the project is (its summary),
 * the honesty label, the interactive in the middle, and the facts it
 * draws on, each quoted from lib/work-data.ts.
 */
export function Frame({
  slug,
  children,
  facts,
}: {
  slug: string;
  children: React.ReactNode;
  /** Quoted facts shown under the interactive: [label, text]. */
  facts: [string, string][];
}) {
  const w = work(slug);
  const e = EXPLAINERS.find((x) => x.slug === slug)!;
  const i = EXPLAINERS.indexOf(e);
  const next = EXPLAINERS[(i + 1) % EXPLAINERS.length]!;
  return (
    <article className="mx-auto max-w-5xl px-6 pt-36 pb-24 md:px-12 md:pt-28">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
          Explain · {e.technique} · after {e.after}
        </p>
        <p className="ideas-tag font-mono text-[0.65rem] tracking-[0.2em] uppercase">
          Illustrative — not real data
        </p>
      </div>
      <h1 className="font-display mt-6 text-5xl leading-[1.02] md:text-7xl">{w.title}</h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted md:text-lg">{w.summary}</p>

      <div className="mt-12">{children}</div>

      <section className="mt-16 border-t border-current/15 pt-8">
        <h2 className="font-mono text-xs tracking-[0.2em] text-muted uppercase">From the project’s own docs</h2>
        <dl className="mt-6 grid gap-6 md:grid-cols-2">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt className="font-display text-lg">{k}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-muted">{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <nav className="mt-16 flex justify-between font-mono text-xs tracking-[0.15em] uppercase">
        <Link href="/ideas/explain" className="text-muted hover:text-foreground">
          ← All explainers
        </Link>
        <Link href={`/ideas/explain/${next.slug}`} className="text-muted hover:text-foreground">
          {work(next.slug).title} →
        </Link>
      </nav>
    </article>
  );
}

/** A small mono caption. */
export function Cap({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">{children}</p>;
}
