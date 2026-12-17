import type { Metadata } from "next";
import Link from "next/link";
import { MotionCursor } from "../../motion/cursor";
import { grotesk } from "../../motion/fonts";
import { LookSwitch } from "../../motion/look-switch";
import { Curtain } from "./curtain";
import { LayerPanel } from "./layer-panel";
import { Magnetic } from "./magnetic";
import { NowStrip } from "./now-strip";
import "../../motion/motion.css";
import "./proto.css";

/**
 * /proto — a rough homepage prototype for the redesign, built only from what
 * Adrian kept on the /motion bench: the L1/L2 Dark/Light pair, F1 Inter
 * Tight headlines, the V1/V2 entrances, the K1 cursor, the R1 iris, one lazy
 * sculpture, the Combined project list and a K3-style sweep.
 *
 * Not linked, not indexed, not in the sitemap. The real homepage is
 * untouched. The shell reuses the bench's `.mo-bench` scope, so the theme,
 * the cursor and the sculpture's theme sync all work unchanged, and it
 * persists across /proto and /proto/[slug] while the morph runs.
 *
 * v2 adds five layers, each switchable from the bottom-left panel
 * (layers.ts): the travelling sculpture, page transitions, image ripple,
 * magnetic controls and the [sample] Now strip.
 */
export const metadata: Metadata = {
  title: "Prototype",
  robots: { index: false, follow: false },
};

const NAV = [
  ["/proto#work", "Work"],
  ["/proto#studio", "Studio"],
  ["/proto#contact", "Contact"],
] as const;

export default function ProtoLayout({ children }: { children: React.ReactNode }) {
  return (
    <main
      data-look="l1"
      data-l-travel="on"
      data-l-curtain="on"
      data-l-ripple="off"
      data-l-magnetic="on"
      data-l-now="on"
      className={`mo-bench pr-shell ${grotesk.variable}`}
    >
      <NowStrip />
      <header className="mo-switch fixed top-4 left-4 z-50 flex items-center gap-1 rounded-full px-2 py-1.5 font-mono text-xs tracking-[0.15em] uppercase">
        {/* The studio name as plain text: the mark is undecided. */}
        <Link href="/proto" data-magnetic className="mo-switch-btn rounded-full px-3 py-1.5 font-semibold">
          N2S
        </Link>
        <nav aria-label="Sections" className="hidden gap-1 sm:flex">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className="mo-switch-btn rounded-full px-3 py-1.5">
              {label}
            </Link>
          ))}
        </nav>
      </header>
      <Curtain>
        <div className="relative z-[1] mx-auto max-w-6xl px-6">{children}</div>
      </Curtain>
      <LookSwitch />
      <LayerPanel />
      <Magnetic />
      <MotionCursor />
    </main>
  );
}
