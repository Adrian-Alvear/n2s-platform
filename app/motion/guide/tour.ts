import { ABOUT } from "@/lib/about";
import { featuredWork, publicWork } from "@/lib/content";
import { SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";

/**
 * The guide's tour (prototype, /motion/guide).
 *
 * EVERY string a stop shows is text that already appears on the site: either
 * imported from the data the pages render, or copied verbatim from a page,
 * with its source noted. Nothing here is written fresh — the test in
 * __tests__/guide-tour.test.ts checks each line against the site's sources.
 */
export type Stop = {
  /** The id of the section on /motion/guide that this stop stands for. */
  id: string;
  /** Short name on the stop's sign in the world, and in the bubble header. */
  sign: string;
  /** The bubble's first line. */
  title: string;
  /** The bubble's second line. */
  line: string;
  /** Where the real page lives on the site. */
  href: string;
};

/** Verbatim from app/(site)/page.tsx (hero, under the headline). */
export const HERO_LINE =
  "Development-led, end to end. We take the problem from the first conversation to the thing that runs.";

/** Verbatim from app/(site)/work/page.tsx (under the "Work" heading). */
export const WORK_LINE =
  "Things Adrian has built, each with the problem, how it works, the decisions behind it, and an honest status.";

/** Verbatim from app/(site)/contact/page.tsx (first sentence under "Contact"). */
export const CONTACT_LINE =
  "Tell us what you’re trying to build, or what isn’t working.";

/** The projects the tour stops at: the first two featured public ones. */
export function tourProjects() {
  const featured = featuredWork(WORK);
  return (featured.length ? featured : publicWork(WORK)).slice(0, 2);
}

export function buildTour(): Stop[] {
  const projects = tourProjects().map<Stop>((w) => ({
    id: `project-${w.slug}`,
    sign: w.title,
    title: w.title,
    line: w.summary,
    href: `/work/${w.slug}`,
  }));
  return [
    { id: "intro", sign: SITE.name, title: SITE.positioning, line: HERO_LINE, href: "/" },
    { id: "work", sign: "Work", title: "Work", line: WORK_LINE, href: "/work" },
    ...projects,
    { id: "about", sign: "About", title: ABOUT.name, line: ABOUT.role, href: "/about" },
    { id: "contact", sign: "Contact", title: "Contact", line: CONTACT_LINE, href: "/contact" },
  ];
}

export const TOUR = buildTour();
