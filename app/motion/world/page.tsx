import type { Metadata } from "next";
import Link from "next/link";
import { ABOUT } from "@/lib/about";
import { publicWork } from "@/lib/content";
import { SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";
import { PROJECTS } from "../projects";
import { CONTACT_LINE, HERO_LINE, WORK_LINE } from "../guide/tour";
import { STOPS } from "./stops";
import { WorldMode } from "./world-mode";
import "./world.css";

/**
 * Prototype, round 2 of the guide: World mode (/motion/world). Noindex via
 * the /motion layout, linked from nowhere on the real site.
 *
 * The page is a stand-in for the site with the same real text. With World
 * mode off (the default) it is just that page: no 3D, no extra download.
 * Switched on, the site opens as an island the robot walks you through.
 */
export const metadata: Metadata = { title: "World · Motion" };

export default function WorldPage() {
  const work = publicWork(WORK);
  return (
    <div className="wd-page" data-scheme="dark">
      <section id="intro" className="wd-section flex min-h-[80vh] flex-col justify-center">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{SITE.name}</p>
        <h1 className="font-display mt-6 max-w-3xl text-5xl leading-[1.02] tracking-[-0.02em] text-balance sm:text-7xl">
          {SITE.positioning}
        </h1>
        <p className="mt-8 max-w-xl text-base leading-relaxed text-muted">{HERO_LINE}</p>
      </section>

      <section id="work" className="wd-section">
        <h2 className="font-display text-4xl sm:text-5xl">Work</h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">{WORK_LINE}</p>
        <ul className="mt-12 grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
          {work.map((w) => (
            <li key={w.slug} id={`work-${w.slug}`} className="scroll-mt-24 border-t border-current/15 pt-4">
              <Link href={`/work/${w.slug}`} className="font-display text-2xl hover:underline">
                {w.title}
              </Link>
              <p className="mt-2 text-sm leading-relaxed text-muted">{w.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="about" className="wd-section">
        <h2 className="font-display text-4xl sm:text-5xl">{ABOUT.name}</h2>
        <p className="mt-2 font-mono text-xs tracking-[0.2em] text-muted uppercase">{ABOUT.role}</p>
      </section>

      <section id="contact" className="wd-section">
        <h2 className="font-display text-4xl sm:text-5xl">Contact</h2>
        <p className="mt-6 max-w-xl text-sm leading-relaxed text-muted">{CONTACT_LINE}</p>
        <a href={`mailto:${SITE.email}`} className="font-display mt-10 inline-block text-3xl break-all sm:text-4xl">
          {SITE.email}
        </a>
      </section>

      <WorldMode stops={STOPS} projects={PROJECTS} email={SITE.email} />
    </div>
  );
}
