import type { Metadata } from "next";
import Link from "next/link";
import { STATUS_LABEL } from "@/lib/content";
import { ABOUT } from "@/lib/about";
import { SERVICES, SITE } from "@/lib/site";
import { PUBLIC } from "../parts";
import { CopyEmail, Cycle } from "./bits";

export const metadata: Metadata = { title: "C · Calm" };

function Section({ id, label, children }: { id: string; label: string; children: React.ReactNode }) {
  return (
    <section id={id} className="grid scroll-mt-6 gap-6 py-16 md:grid-cols-[9rem_1fr] md:gap-10 md:py-20">
      <h2 className="font-mono text-xs tracking-[0.2em] text-muted uppercase md:pt-1">{label}</h2>
      <div>{children}</div>
    </section>
  );
}

/**
 * C — a plain, text-first list: Building · Projects · Now · Contact, with
 * lots of space and only tiny confirmations ("Copied"). Its one moment is
 * the headline cycling once through Plans. Builds. Checks. Ships.
 */
export default function CalmC() {
  return (
    <div className="mx-auto max-w-3xl px-6 pb-24">
      <header className="pt-10 font-mono text-xs tracking-[0.2em] uppercase">
        <span className="font-semibold">N2S</span>
      </header>

      <div className="pt-28 pb-16 md:pt-40 md:pb-20">
        <Cycle />
        <p className="mt-8 max-w-lg text-lg leading-relaxed text-muted">{SITE.positioning.replace("'", "’")}</p>
      </div>

      <Section id="building" label="Building">
        <ul className="space-y-5">
          {SERVICES.map((s) => (
            <li key={s.title}>
              <span className="font-medium">{s.title}</span>
              <span className="text-muted"> — {s.body}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="projects" label="Projects">
        <ul className="space-y-7">
          {PUBLIC.map((w) => (
            <li key={w.slug}>
              <Link href={`/work/${w.slug}`} className="group block">
                <span className="flex flex-wrap items-baseline gap-x-3">
                  <span className="font-medium underline decoration-transparent underline-offset-4 group-hover:decoration-current/40">
                    {w.title}
                  </span>
                  <span className="font-mono text-xs text-muted">
                    {w.year} · {STATUS_LABEL[w.status]}
                  </span>
                </span>
                <span className="mt-1 block text-sm leading-relaxed text-muted">{w.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="now" label="Now">
        <p className="text-muted">[placeholder — what&rsquo;s being worked on now; no live source yet]</p>
      </Section>

      <Section id="contact" label="Contact">
        <p className="text-lg">Tell us what isn&rsquo;t working.</p>
        <p className="mt-3">
          <CopyEmail email={SITE.email} />
        </p>
        <p className="mt-3">
          <a href={ABOUT.links.github} className="text-muted underline decoration-current/30 underline-offset-4 hover:text-current">
            GitHub
          </a>
        </p>
      </Section>
    </div>
  );
}
