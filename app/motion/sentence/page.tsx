import type { Metadata } from "next";
import { PROJECTS } from "../projects";
import { SentenceMenu } from "../sentence-menu";

/** Concept 3 (round 8, kept): the sentence menu. See ../sentence-menu.tsx. */
export const metadata: Metadata = { title: "Sentence · Motion" };

export default function Sentence() {
  return <SentenceMenu projects={PROJECTS} base="/motion" />;
}
