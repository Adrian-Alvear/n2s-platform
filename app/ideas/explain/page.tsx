import Link from "next/link";
import { EXPLAINERS, work } from "./registry";

export const metadata = { title: "Explain" };

/** Index of the per-project explainers. Notes for review, not site copy. */
export default function ExplainIndex() {
  return (
    <div className="mx-auto max-w-4xl px-6 pt-40 pb-24">
      <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">
        Ideas · explainers · one per project · rough · illustrative
      </p>
      <ul className="mt-12 divide-y divide-current/15 border-y border-current/15">
        {EXPLAINERS.map((e, i) => (
          <li key={e.slug}>
            <Link href={`/ideas/explain/${e.slug}`} className="flex items-baseline gap-6 py-7">
              <span className="font-mono text-xs text-muted">{String.fromCharCode(97 + i)}</span>
              <span>
                <span className="font-display block text-3xl md:text-4xl">{work(e.slug).title}</span>
                <span className="mt-1 block font-mono text-[0.65rem] tracking-[0.15em] text-muted uppercase">
                  {e.technique} · after {e.after}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
