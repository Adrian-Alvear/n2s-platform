import Link from "next/link";

/** Small links between the bench and the three presentation concepts
 *  (round 8). Lab only. */
const LINKS = [
  ["/motion", "Bench"],
  ["/motion/index-problems", "1 Problem index"],
  ["/motion/sculptures", "2 Sculptures"],
  ["/motion/sentence", "3 Sentence"],
] as const;

export function LabNav() {
  return (
    <nav
      aria-label="Lab"
      className="mo-switch fixed top-4 left-4 z-50 flex flex-wrap gap-1 rounded-full px-2 py-1.5 font-mono text-[0.65rem] tracking-[0.15em] uppercase"
    >
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className="mo-switch-btn rounded-full px-2.5 py-1">
          {label}
        </Link>
      ))}
    </nav>
  );
}
