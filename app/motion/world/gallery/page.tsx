import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { PROJECTS } from "../../projects";
import { PremiumShell } from "../premium/shell";
import { SiteText } from "../premium/site-text";
import { STOPS } from "../stops";
import "../premium/premium.css";

/**
 * Premium demo: Dark Gallery (/motion/world/gallery): a dark concrete hall, one lit slab per project, the camera on an authored rail.
 * Noindex via the /motion layout, linked from nowhere on the real site. The
 * page is the normal site text; the 3D is lazy and opens over it.
 */
export const metadata: Metadata = { title: "Dark Gallery · Motion" };

export default function Page() {
  return (
    <>
      <SiteText />
      <PremiumShell demo="gallery" stops={STOPS} projects={PROJECTS} email={SITE.email} label="Enter the gallery" />
    </>
  );
}
