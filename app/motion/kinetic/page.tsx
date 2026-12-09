import type { Metadata } from "next";
import { Suspense } from "react";
import { PROJECTS } from "../projects";
import { Kinetic } from "./kinetic";

/** Round 9 concept B (rough): kinetic type + image warp. See ./kinetic.tsx. */
export const metadata: Metadata = { title: "Kinetic · Motion" };

export default function KineticPage() {
  return (
    <Suspense>
      <Kinetic projects={PROJECTS} />
    </Suspense>
  );
}
