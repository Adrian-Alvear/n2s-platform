/**
 * The content model (docs/BUILD-PROMPT.md §2.3).
 *
 * A Lab entry and a client case study are THE SAME SHAPE — one record type,
 * differing only in which fields are populated and whether a client is
 * attached. When the first client project lands, publishing it is filling in
 * fields, not building a new section.
 *
 * This file is deliberately design-agnostic: plain typed data and pure
 * selectors, no markup. The pages that render it can be redesigned freely.
 *
 * FACTS ONLY (§8). Every claim in `lib/work-data.ts` is taken from the
 * project's own README, CLAUDE.md, HANDOFF/DECISIONS docs or git log. Nothing
 * is invented: no metrics, no users, no outcomes that the repos don't state.
 */

export type Visibility = "private" | "public";

/**
 * Where a project stands, stated honestly. The label is what the page shows;
 * `statusNote` on the record says the specifics.
 */
export type WorkStatus = "in-use" | "working" | "prototype" | "not-deployed";

export const STATUS_LABEL: Record<WorkStatus, string> = {
  "in-use": "In daily use",
  working: "Working build",
  prototype: "Prototype",
  "not-deployed": "Not deployed yet",
};

/** A real screenshot, copied from the project's repo into public/work/<slug>/. */
export type Shot = {
  src: string;
  alt: string;
  width: number;
  height: number;
  /** Shown under the image. Say what is real and what is test data. */
  caption?: string;
};

export type WorkLink = { label: string; href: string };

export type Decision = { title: string; body: string };

export type Work = {
  slug: string;
  title: string;
  /** One line, shown in listings and as the page description. */
  summary: string;
  year: number;
  status: WorkStatus;
  /** The specifics behind the status, e.g. what runs where. */
  statusNote?: string;
  /** What was wrong, or missing, before this existed. */
  problem: string;
  /** What was built: features, in plain sentences. */
  built: string[];
  /** How it works underneath. */
  howItWorks: string[];
  stack: string[];
  /** Key decisions and trade-offs, from the repo's own docs. */
  decisions: Decision[];
  shots: Shot[];
  /** Public links only. A private repo is not linked — it would 404. */
  links: WorkLink[];
  /**
   * Demo video. EMPTY until one is recorded; the page renders nothing for it.
   * Never fill this with stock or placeholder footage.
   */
  video?: { src: string; poster?: string; caption?: string };
  /** Present only for real client work. Its absence makes this a Lab piece. */
  client?: string;
  /** What changed as a result. Never invent this (§8). */
  outcome?: string;
  visibility: Visibility;
  /** Shown on the home page's selected-work area. */
  featured?: boolean;
};

/** A Lab piece is work with no client attached. */
export function isLab(work: Work): boolean {
  return work.client === undefined;
}

export function publicWork(all: Work[]): Work[] {
  return all.filter((w) => w.visibility === "public");
}

/** Client case studies: public work with a client. None yet. */
export function caseStudies(all: Work[]): Work[] {
  return publicWork(all).filter((w) => !isLab(w));
}

/** Featured public work, in registry order (the registry is the ranking). */
export function featuredWork(all: Work[]): Work[] {
  return publicWork(all).filter((w) => w.featured);
}

export function findWork(slug: string, all: Work[]): Work | undefined {
  return publicWork(all).find((w) => w.slug === slug);
}

/** Every distinct technology across the given work, in first-seen order. */
export function stackAcross(all: Work[]): string[] {
  return [...new Set(publicWork(all).flatMap((w) => w.stack))];
}
