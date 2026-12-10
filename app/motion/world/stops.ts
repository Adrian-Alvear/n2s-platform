import { ABOUT } from "@/lib/about";
import { publicWork } from "@/lib/content";
import { SITE } from "@/lib/site";
import { WORK } from "@/lib/work-data";
import { CONTACT_LINE, HERO_LINE, WORK_LINE } from "../guide/tour";

/**
 * World mode's stops (round 2 of the guide, /motion/world): the site as
 * places. EVERY string here is text the site already shows — imported from
 * the data the pages render, or the verbatim lines in ../guide/tour.ts.
 * __tests__/world-stops.test.ts checks each one against the site's sources.
 */
export type Place = "intro" | "work" | "project" | "about" | "contact";

export type WorldStop = {
  id: string;
  place: Place;
  /** Short name: place chips, signs, bubble header. */
  sign: string;
  title: string;
  line: string;
  /** The real page. */
  href: string;
  /** The section (or list item) on /motion/world it stands for. */
  sectionId: string;
  /** Projects only. */
  slug?: string;
};

export function buildStops(): WorldStop[] {
  const projects = publicWork(WORK).map<WorldStop>((w) => ({
    id: `project-${w.slug}`,
    place: "project",
    sign: w.title,
    title: w.title,
    line: w.summary,
    href: `/work/${w.slug}`,
    sectionId: `work-${w.slug}`,
    slug: w.slug,
  }));
  return [
    { id: "intro", place: "intro", sign: SITE.name, title: SITE.positioning, line: HERO_LINE, href: "/", sectionId: "intro" },
    { id: "work", place: "work", sign: "Work", title: "Work", line: WORK_LINE, href: "/work", sectionId: "work" },
    ...projects,
    { id: "about", place: "about", sign: "About", title: ABOUT.name, line: ABOUT.role, href: "/about", sectionId: "about" },
    { id: "contact", place: "contact", sign: "Contact", title: "Contact", line: CONTACT_LINE, href: "/contact", sectionId: "contact" },
  ];
}

export const STOPS = buildStops();
