import Link from "next/link";

/** Small links between the bench and the presentation concepts. Lab only.
 *  Round 8 verdict: concept 1, the problem index, is dropped; its page stays
 *  at /motion/index-problems but is off this nav. */
const LINKS = [
  ["/motion", "Bench"],
  ["/motion/sculptures", "Sculptures"],
  ["/motion/sentence", "Sentence"],
  ["/motion/combined", "A Combined"],
  ["/motion/kinetic", "B Kinetic"],
] as const;

export function LabNav() {
  return (
    <nav
      aria-label="Lab"
      className="mo-switch fixed top-[4.5rem] left-4 z-50 max-w-[calc(100vw-2rem)] md:top-4 flex flex-wrap gap-1 rounded-full px-2 py-1.5 font-mono text-[0.65rem] tracking-[0.15em] uppercase"
    >
      {LINKS.map(([href, label]) => (
        <Link key={href} href={href} className="mo-switch-btn rounded-full px-2.5 py-1">
          {label}
        </Link>
      ))}
    </nav>
  );
}
