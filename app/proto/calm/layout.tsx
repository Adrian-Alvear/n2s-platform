import type { Metadata } from "next";
import { grotesk } from "../../motion/fonts";
import { LookSwitch } from "../../motion/look-switch";
import { CalmSwitcher } from "./switcher";
import "../../motion/motion.css";
import "./calm.css";

/**
 * /proto/calm/{a,b,c} — three STILL homepage layouts, to judge layout, type
 * and feel before any motion. Nothing moves except the V1 headline rise and
 * each layout's one named moment. No 3D, no particles, no magnetic pull;
 * the K1 cursor is a switch, off by default. Dark/Light pair and Inter Tight
 * from the bench (.mo-bench scope). Noindex, not linked, not in the sitemap;
 * /proto (v2) is untouched in app/proto/(v2).
 */
export const metadata: Metadata = {
  title: "Calm",
  robots: { index: false, follow: false },
};

export default function CalmLayout({ children }: { children: React.ReactNode }) {
  return (
    <main data-look="l1" className={`mo-bench pr-calm ${grotesk.variable}`}>
      {children}
      <LookSwitch />
      <CalmSwitcher />
    </main>
  );
}
