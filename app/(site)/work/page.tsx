import type { Metadata } from "next";
import { publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";
import { WorkCard } from "@/components/work/work-card";

export const metadata: Metadata = {
  title: "Work",
  description:
    "Software Adrian Alvear has built: a browser, an agent orchestrator, a 3D launch story, a morning brief, a news feed, a Windows window manager and a family dashboard.",
  alternates: { canonical: "/work" },
};

/* RESTYLE LATER: plain listing of lib/work-data.ts. */
export default function WorkIndex() {
  const work = publicWork(WORK);

  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <h1 className="font-display text-4xl sm:text-5xl">Work</h1>
      <p className="mt-4 max-w-xl text-sm leading-relaxed text-muted">
        Things Adrian has built, each with the problem, how it works, the
        decisions behind it, and an honest status.
      </p>

      <ul className="mt-14 grid grid-cols-1 gap-12 md:grid-cols-2">
        {work.map((w) => (
          <li key={w.slug}>
            <WorkCard work={w} />
          </li>
        ))}
      </ul>
    </main>
  );
}
