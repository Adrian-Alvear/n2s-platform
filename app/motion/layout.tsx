import type { Metadata } from "next";
import { MotionCursor } from "./cursor";
import { grotesk } from "./fonts";
import { LabNav } from "./lab-nav";
import { LookSwitch } from "./look-switch";
import "./motion.css";

/** Motion test bench and its detail pages. Not linked, not indexed, not in
 *  the sitemap. The shell (theme, cursor) lives here so it persists across
 *  /motion and /motion/[slug] while the card ↔ page morph runs. */
export const metadata: Metadata = {
  title: "Motion",
  robots: { index: false, follow: false },
};

export default function MotionLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main
      data-look="l1"
      className={`mo-bench ${grotesk.variable} mx-auto max-w-5xl px-6 pb-[40vh]`}
    >
      {children}
      <LabNav />
      <LookSwitch />
      <MotionCursor />
    </main>
  );
}
