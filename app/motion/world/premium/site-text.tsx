import Link from "next/link";
import { ABOUT } from "@/lib/about";
import { publicWork } from "@/lib/content";
import { SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";
import { CONTACT_LINE, HERO_LINE, WORK_LINE } from "../../guide/tour";

/**
 * The normal site under the premium demos: the same real text as the stops,
 * as plain markup. It is what Exit returns to, what readers and crawlers
 * get, and the whole page when WebGL is missing.
 */
export function SiteText() {
  const work = publicWork(WORK);
  return (
    <div className="pm-page">
      <section id="intro" className="pm-section flex min-h-[80vh] flex-col justify-center">
        <p className="pm-kicker">{SITE.name}</p>
        <h1 className="mt-6 max-w-3xl text-5xl leading-[1.02] font-semibold tracking-[-0.025em] text-balance sm:text-7xl">{SITE.positioning}</h1>
        <p className="mt-8 max-w-xl text-base leading-relaxed opacity-65">{HERO_LINE}</p>
      </section>

      <section id="work" className="pm-section">
        <h2 className="text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">Work</h2>
        <p className="mt-4 max-w-xl text-sm leading-relaxed opacity-65">{WORK_LINE}</p>
        <ul className="mt-12 grid grid-cols-1 gap-x-12 gap-y-8 md:grid-cols-2">
          {work.map((w) => (
            <li key={w.slug} id={`work-${w.slug}`} className="scroll-mt-24 border-t border-current/15 pt-4">
              <Link href={`/work/${w.slug}`} className="text-2xl font-semibold hover:underline">
                {w.title}
              </Link>
              <p className="mt-2 text-sm leading-relaxed opacity-65">{w.summary}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="about" className="pm-section">
        <h2 className="text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">{ABOUT.name}</h2>
        <p className="pm-kicker mt-3">{ABOUT.role}</p>
      </section>

      <section id="contact" className="pm-section">
        <h2 className="text-4xl font-semibold tracking-[-0.02em] sm:text-5xl">Contact</h2>
        <p className="mt-6 max-w-xl text-sm leading-relaxed opacity-65">{CONTACT_LINE}</p>
        <a href={`mailto:${SITE.email}`} className="mt-10 inline-block text-3xl font-semibold break-all sm:text-4xl">
          {SITE.email}
        </a>
      </section>
    </div>
  );
}
