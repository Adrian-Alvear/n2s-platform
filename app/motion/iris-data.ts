import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import type { IrisItem } from "./iris-cards";

/** The first three public projects with a real screenshot (round 2), used by
 *  the R1 cards and their /motion/[slug] detail pages (round 7). */
export const IRIS: IrisItem[] = publicWork(WORK)
  .filter((w) => w.shots.length > 0)
  .slice(0, 3)
  .map((w) => {
    const shot = w.shots[0]!;
    return { slug: w.slug, title: w.title, summary: w.summary, ...shot };
  });

/** Shared view-transition names: the card ↔ the detail hero, and the two
 *  titles. One pair per slug. */
export const morphName = (slug: string) => `work-${slug}`;
export const titleName = (slug: string) => `work-title-${slug}`;
