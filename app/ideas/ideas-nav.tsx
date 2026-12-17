"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  ["/ideas/machine", "1 Machine"],
  ["/ideas/sculpt", "2 Sculpt"],
  ["/ideas/theatre", "3 Theatre"],
  ["/ideas/explain", "4 Explain"],
] as const;

/** Small links between the three concepts. Lab only. */
export function IdeasNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Concepts"
      className="mo-switch fixed top-[4.5rem] left-4 z-50 flex max-w-[calc(100vw-2rem)] flex-wrap gap-1 rounded-full px-2 py-1.5 font-mono text-[0.65rem] tracking-[0.15em] uppercase md:top-4"
    >
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          aria-current={path === href ? "page" : undefined}
          aria-pressed={path === href || path.startsWith(`${href}/`)}
          className="mo-switch-btn rounded-full px-2.5 py-1"
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
