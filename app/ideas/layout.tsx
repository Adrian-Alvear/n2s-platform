import type { Metadata } from "next";
import { MotionCursor } from "../motion/cursor";
import { grotesk } from "../motion/fonts";
import { LookSwitch } from "../motion/look-switch";
import "../motion/motion.css";
import { IdeasNav } from "./ideas-nav";
import "./ideas.css";

/**
 * /ideas — three rough interaction concepts built from the approved motion
 * kit (app/motion). Not linked, not indexed, not in the sitemap. Same shell
 * as the bench: `.mo-bench` carries the Dark / Light look and the K1 cursor.
 * No N2S mark, no orrery (the orrery belongs to /hub only).
 */
export const metadata: Metadata = {
  title: { default: "Ideas", template: "%s · Ideas" },
  robots: { index: false, follow: false },
};

export default function IdeasLayout({ children }: { children: React.ReactNode }) {
  return (
    <main data-look="l1" className={`mo-bench ideas ${grotesk.variable}`}>
      {children}
      <IdeasNav />
      <LookSwitch />
      <MotionCursor />
    </main>
  );
}
