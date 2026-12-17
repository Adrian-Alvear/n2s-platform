import Link from "next/link";
import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";

/** Shared bits for the three calm layouts. Copy only from lib/ and the live
 *  home page. */
export const PUBLIC = publicWork(WORK);

/** A plain top line: the name as text (the mark is undecided), three links. */
export function CalmHeader({ links }: { links: [string, string][] }) {
  return (
    <header className="flex items-baseline justify-between py-6 font-mono text-xs tracking-[0.2em] uppercase">
      <span className="font-semibold">N2S</span>
      <nav aria-label="Sections" className="flex gap-6 text-muted">
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="hover:text-current">
            {label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">{children}</p>;
}

export function FooterPlaceholder() {
  return (
    <footer className="border-t border-current/15 py-10 font-mono text-xs tracking-[0.2em] text-muted uppercase">
      [placeholder — footer]
    </footer>
  );
}
