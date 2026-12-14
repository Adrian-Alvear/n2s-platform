import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { PROJECTS } from "../../projects";
import { PremiumShell } from "../premium/shell";
import { SiteText } from "../premium/site-text";
import { STOPS } from "../stops";
import "../premium/premium.css";

/**
 * Premium demo: Glass Figure (/motion/world/glass): a faceless mirror figure walks you from screen to screen in a dark, foggy space.
 * Noindex via the /motion layout, linked from nowhere on the real site. The
 * page is the normal site text; the 3D is lazy and opens over it.
 */
export const metadata: Metadata = { title: "Glass Figure · Motion" };

export default function Page() {
  return (
    <>
      <SiteText />
      <PremiumShell demo="glass" stops={STOPS} projects={PROJECTS} email={SITE.email} label="Enter with the guide" />
    </>
  );
}
