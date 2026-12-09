import type { Metadata } from "next";
import { PROJECTS } from "../projects";
import { SentenceMenu } from "../sentence-menu";

/**
 * Round 9 concept A (rough): COMBINED. The sentence menu is the project
 * list; clicking a name morphs (round 7) the floating preview and the title
 * into /motion/combined/<slug>, whose hero is that project's own sculpture.
 */
export const metadata: Metadata = { title: "Combined · Motion" };

export default function Combined() {
  return <SentenceMenu projects={PROJECTS} base="/motion/combined" />;
}
