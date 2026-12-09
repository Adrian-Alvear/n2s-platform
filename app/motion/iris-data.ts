import type { IrisItem } from "./iris-cards";
import { PROJECTS } from "./projects";

/** The first three public projects with a real screenshot (round 2), used by
 *  the R1 cards. */
export const IRIS: IrisItem[] = PROJECTS.filter((p) => p.shot)
  .slice(0, 3)
  .map((p) => ({ slug: p.slug, title: p.title, summary: p.summary, ...p.shot! }));

/** Shared view-transition names: the card ↔ the detail hero, and the two
 *  titles. One pair per slug. */
export const morphName = (slug: string) => `work-${slug}`;
export const titleName = (slug: string) => `work-title-${slug}`;
