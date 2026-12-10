import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT } from "@/lib/about";
import { publicWork } from "@/lib/content";
import { SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";
import { Guide } from "./guide";
import { CONTACT_LINE, HERO_LINE, TOUR, WORK_LINE, tourProjects } from "./tour";
import "./guide.css";

/**
 * Prototype: an OPTIONAL guide mode (/motion/guide). Noindex through the
 * /motion layout, linked from nowhere on the real site.
 *
 * The page is a compact stand-in for the site — the same real text, one
 * section per tour stop — so the guide has something to walk through. With
 * the guide off (the default) it is a plain page and loads no 3D at all.
 */
export const metadata: Metadata = { title: "Guide · Motion" };

export default function GuidePage() {
  const work = publicWork(WORK);
  const spotlight = tourProjects();

  return (
    <div className="gd-page" data-scheme="dark">
      <section id="intro" data-guide-stop className="gd-section flex min-h-[80vh] flex-col justify-center">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{SITE.name}</p>
        <h1 className="font-display mt-6 max-w-3xl text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-7xl">
          {SITE.positioning}
        </h1>
        <p className="mt-8 max-w-xl text-base leading-relaxed text-muted">{HERO_LINE}</p>
      </section>

      <section id="work" data-guide-stop className="gd-section">
        <h2 className="font-display text-4xl sm:text-5xl">Work</h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{WORK_LINE}</p>
        <ul className="mt-12 grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
          {work.map((w) => (
            <li key={w.slug} className="border-t border-current/15 pt-4">
              <Link href={`/work/${w.slug}`} className="font-display text-2xl hover:underline">
                {w.title}
              </Link>
              <p className="mt-2 text-sm leading-relaxed text-muted">{w.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      {spotlight.map((w) => {
        const shot = w.shots[0];
        return (
          <section key={w.slug} id={`project-${w.slug}`} data-guide-stop className="gd-section">
            <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{w.year}</p>
            <h2 className="font-display mt-4 text-5xl sm:text-6xl">{w.title}</h2>
            <p className="mt-4 max-w-2xl leading-relaxed text-muted">{w.summary}</p>
            {shot && (
              /* eslint-disable-next-line @next/next/no-img-element -- test bench, fixed-size real screenshot */
              <img
                src={shot.src}
                alt={shot.alt}
                width={shot.width}
                height={shot.height}
                loading="lazy"
                className="mt-10 w-full max-w-3xl rounded-lg border border-current/15"
              />
            )}
          </section>
        );
      })}

      <section id="about" data-guide-stop className="gd-section">
        <h2 className="font-display text-4xl sm:text-5xl">{ABOUT.name}</h2>
        <p className="mt-2 font-mono text-xs tracking-[0.2em] text-muted uppercase">{ABOUT.role}</p>
      </section>

      <section id="contact" data-guide-stop className="gd-section">
        <h2 className="font-display text-4xl sm:text-5xl">Contact</h2>
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted">{CONTACT_LINE}</p>
        <a href={`mailto:${SITE.email}`} className="font-display mt-10 inline-block text-3xl break-all sm:text-4xl">
          {SITE.email}
        </a>
      </section>

      <Guide stops={TOUR} />
    </div>
  );
}
