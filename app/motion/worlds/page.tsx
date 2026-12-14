import type { Metadata } from "next";
import Link from "next/link";

/**
 * Index of the World mode demos: the whole site as one optional 3D space,
 * never replacing the normal site. Lab only, never indexed. Gallery and
 * Glass are built on another branch and served on port 3300 for now.
 */
export const metadata: Metadata = { title: "Worlds · Motion", robots: { index: false, follow: false } };

const DEMOS = [
  ["/motion/worlds/monoliths", "C · Monolith Field", "Seven dark slabs in fog over a mirror floor, one per project; the camera glides between them."],
  ["/motion/worlds/tunnel", "E · Light Tunnel", "A corridor of thin light frames; each project is a gate that opens into its screen."],
  ["/motion/worlds/desk", "D · Night Studio Desk", "A desk at night under a warm lamp; the camera pushes into the monitor, where the site lives."],
  ["http://localhost:3300/motion/world/gallery", "A · Dark Gallery", "Built on the other branch (port 3300)."],
  ["http://localhost:3300/motion/world/glass", "B · Glass Figure", "Built on the other branch (port 3300)."],
] as const;

export default function WorldsIndex() {
  return (
    <section className="pt-32">
      <h1 className="font-display text-5xl">Worlds</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
        World mode directions: the site as one immersive space, optional, beside the normal site. Scroll, arrow keys or
        swipe to move; Esc leaves.
      </p>
      <ul className="mt-12 grid gap-8">
        {DEMOS.map(([href, name, line]) => (
          <li key={href}>
            <Link href={href} className="font-display text-2xl hover:text-[var(--mo-accent)]">
              {name} →
            </Link>
            <p className="mt-1 text-sm text-muted">{line}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
