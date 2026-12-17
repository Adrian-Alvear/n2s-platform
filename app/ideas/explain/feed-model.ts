/**
 * The Feed explainer's ranking, as pure functions. The RULES are the ones
 * lib/work-data.ts states (boost and bury terms, source priority, words
 * shared with items opened or saved, relevance halving every two days,
 * stories with 3+ sources). The ITEMS and every weight are ILLUSTRATIVE:
 * placeholders, not real feed data and not the real coefficients.
 */
export type Item = {
  id: string;
  source: "RSS" | "YouTube" | "GitHub" | "Blog" | "Not chosen";
  /** +1 boost term, -1 bury term, 0 neither. */
  term: -1 | 0 | 1;
  /** Source priority, 0–1. */
  priority: number;
  /** Shares words with items opened or saved. */
  shared: boolean;
  ageDays: number;
  story?: string;
};

export const ITEMS: Item[] = [
  { id: "A", source: "RSS", term: 0, priority: 0.5, shared: false, ageDays: 0.5, story: "s1" },
  { id: "B", source: "YouTube", term: 1, priority: 0.3, shared: false, ageDays: 3 },
  { id: "C", source: "Not chosen", term: 1, priority: 1, shared: true, ageDays: 0.2 },
  { id: "D", source: "GitHub", term: 0, priority: 0.9, shared: true, ageDays: 1, story: "s1" },
  { id: "E", source: "Blog", term: -1, priority: 0.6, shared: false, ageDays: 0.3 },
  { id: "F", source: "RSS", term: 1, priority: 0.2, shared: true, ageDays: 5 },
  { id: "G", source: "RSS", term: 0, priority: 0.4, shared: false, ageDays: 0.8, story: "s1" },
  { id: "H", source: "Blog", term: 0, priority: 0.1, shared: false, ageDays: 2 },
];

export const STEPS = ["Sources", "Boost and bury", "Priority", "What you open", "Time first", "Stories", "Why"] as const;

/** 0–100 score of an item with the first `step + 1` rules on. */
export function score(it: Item, step: number): number {
  let s = 40;
  if (step >= 1) s += 25 * it.term;
  if (step >= 2) s += 20 * it.priority;
  if (step >= 3 && it.shared) s += 15;
  if (step >= 4) s *= 0.5 ** (it.ageDays / 2);
  return Math.round(Math.min(100, Math.max(0, s)));
}

export const included = (it: Item) => it.source !== "Not chosen";

/** Rank order at a step: excluded items sink to the bottom. */
export function ranked(step: number): Item[] {
  return [...ITEMS].sort((a, b) => {
    if (included(a) !== included(b)) return included(a) ? -1 : 1;
    return score(b, step) - score(a, step) || a.id.localeCompare(b.id);
  });
}

/** Stories covered by three or more sources. */
export function bigStories(): Set<string> {
  const n = new Map<string, number>();
  ITEMS.filter(included).forEach((i) => i.story && n.set(i.story, (n.get(i.story) ?? 0) + 1));
  return new Set([...n].filter(([, c]) => c >= 3).map(([s]) => s));
}

/** "Why am I seeing this?" — only from the factors that actually scored. */
export function why(it: Item): string {
  const r: string[] = [];
  if (it.term > 0) r.push("boost term");
  if (it.term < 0) r.push("bury term");
  if (it.priority >= 0.5) r.push("high-priority source");
  if (it.shared) r.push("like items you opened");
  if (it.ageDays <= 1) r.push("fresh");
  return r.length ? r.join(" · ") : "nothing matched";
}
