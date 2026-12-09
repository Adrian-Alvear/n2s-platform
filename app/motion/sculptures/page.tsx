import type { Metadata } from "next";
import { PROJECTS } from "../projects";
import { SculptureStory } from "./stage";

/** Concept 2 (round 8, rough): a sculpture per project. See ./stage.tsx. */
export const metadata: Metadata = { title: "Sculptures · Motion" };

export default function Sculptures() {
  return (
    <section className="pt-20">
      <SculptureStory projects={PROJECTS} />
    </section>
  );
}
