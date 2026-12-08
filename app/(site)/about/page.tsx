import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { ABOUT } from "@/lib/about";
import { publicWork, stackAcross } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "About",
  description: "Adrian Alvear, founder of N2S: what he builds and how to reach him.",
  alternates: { canonical: "/about" },
};

/*
 * The personal layer. RESTYLE LATER: plain on purpose.
 * Only verifiable facts; empty fields in lib/about.ts render nothing.
 */
export default function About() {
  const work = publicWork(WORK);
  const stack = stackAcross(WORK);
  const links = [
    { label: "GitHub", href: ABOUT.links.github },
    { label: "LinkedIn", href: ABOUT.links.linkedin },
    { label: "Résumé (PDF)", href: ABOUT.links.resume },
    { label: "Email", href: `mailto:${SITE.email}` },
  ].filter((l) => l.href);

  return (
    <main className="mx-auto max-w-3xl px-6 py-16">
      <div className="flex flex-wrap items-center gap-8">
        {ABOUT.photo && (
          <Image
            src={ABOUT.photo}
            alt={ABOUT.name}
            width={128}
            height={128}
            unoptimized
            className="h-32 w-32 rounded-full object-cover"
          />
        )}
        <div>
          <h1 className="font-display text-4xl sm:text-5xl">{ABOUT.name}</h1>
          <p className="mt-2 font-mono text-xs tracking-[0.2em] text-muted uppercase">{ABOUT.role}</p>
        </div>
      </div>

      {ABOUT.bio.length > 0 && (
        <div className="mt-10 max-w-xl space-y-4 leading-relaxed">
          {ABOUT.bio.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
      )}

      <ul className="mt-10 flex flex-wrap gap-6">
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} className="n2s-link font-mono text-xs tracking-wide uppercase" rel="noopener">
              {l.label} <span className="n2s-arrow">→</span>
            </a>
          </li>
        ))}
      </ul>

      <section className="mt-16">
        <h2 className="font-mono text-xs tracking-[0.2em] text-muted uppercase">What he has built</h2>
        <ul className="mt-6 divide-y divide-rule">
          {work.map((w) => (
            <li key={w.slug} className="py-4">
              <Link href={`/work/${w.slug}`} className="group block">
                <span className="font-display text-xl transition-colors group-hover:text-accent">{w.title}</span>
                <span className="mt-1 block text-sm text-muted">{w.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-16">
        <h2 className="font-mono text-xs tracking-[0.2em] text-muted uppercase">Tools across these projects</h2>
        <ul className="mt-6 flex flex-wrap gap-2">
          {stack.map((t) => (
            <li key={t} className="rounded-full border border-rule px-3 py-1 font-mono text-xs">
              {t}
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
