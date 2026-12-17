import type { Work } from "@/lib/content";
import { WORK } from "@/lib/work-data";

/**
 * One explainer per project, each in a different, proven explainer style.
 * Facts come only from lib/work-data.ts; the technique names credit where
 * each style comes from. (family-dashboard has no explainer: its real data
 * can't be shown, and it wasn't in this round.)
 */
export const EXPLAINERS = [
  { slug: "axa", technique: "Simulation + run trace", after: "samwho.dev · Bostock" },
  { slug: "still", technique: "Hover to look underneath", after: "Setosa" },
  { slug: "morning-brief", technique: "Step-through", after: "The Secret Lives of Data (Raft)" },
  { slug: "feed", technique: "Scroll, one rule per section", after: "MLU-Explain" },
  { slug: "launches", technique: "Build-up with a time slider", after: "Bartosz Ciechanowski" },
  { slug: "keyhints", technique: "Drag through the layers", after: "Red Blob Games" },
] as const;

export type ExplainSlug = (typeof EXPLAINERS)[number]["slug"];

export function work(slug: string): Work {
  const w = WORK.find((x) => x.slug === slug);
  if (!w) throw new Error(`No work record for ${slug}`);
  return w;
}
