import { publicWork, type Shot } from "@/lib/content";
import { WORK } from "@/lib/work-data";

/**
 * Every public project, reduced to what the lab presentations use (round 8).
 * Text comes only from lib/work-data.ts; nothing here is written fresh.
 */
export type Project = {
  slug: string;
  title: string;
  summary: string;
  /** The first sentence of the record's `problem`. */
  problemLead: string;
  shot?: Shot;
  /** The first three `built` items (round 11, the K6 theatre's lanes). */
  built: string[];
  stack: string[];
  /** The first `howItWorks` item (round 11b, K7's "how it works" beat). */
  how: string;
};

const firstSentence = (s: string) => s.split(/(?<=[.!?])\s+/)[0] ?? s;

export const PROJECTS: Project[] = publicWork(WORK).map((w) => ({
  slug: w.slug,
  title: w.title,
  summary: w.summary,
  problemLead: firstSentence(w.problem),
  shot: w.shots[0],
  built: w.built.slice(0, 3),
  stack: w.stack,
  how: w.howItWorks[0] ?? "",
}));
