import Link from "next/link";

export const metadata = { title: "Ideas" };

const CONCEPTS = [
  ["/ideas/machine", "1", "Problem → product", "A one-line problem travels the pipeline: conversation, split, build, verify, ship."],
  ["/ideas/sculpt", "2", "Your problem, sculpted", "Type, and the object reshapes from the text itself. Same words, same object."],
  ["/ideas/theatre", "3", "Agent theatre", "An illustrative replay of a commander splitting work, a verify gate, and one decision for you."],
] as const;

/** Index of the three rough concepts. Descriptions are notes for review,
 *  not site copy. */
export default function IdeasIndex() {
  return (
    <div className="mx-auto max-w-4xl px-6 pt-40 pb-24">
      <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
        Ideas · rough concepts · not indexed
      </p>
      <ul className="mt-12 divide-y divide-current/15 border-y border-current/15">
        {CONCEPTS.map(([href, n, title, note]) => (
          <li key={href}>
            <Link href={href} className="group flex items-baseline gap-6 py-8">
              <span className="font-mono text-xs text-muted">{n}</span>
              <span>
                <span className="font-display block text-3xl md:text-5xl">{title}</span>
                <span className="mt-2 block max-w-xl text-sm text-muted">{note}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
