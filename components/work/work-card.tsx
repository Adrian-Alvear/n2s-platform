import Image from "next/image";
import Link from "next/link";
import { STATUS_LABEL, type Work } from "@/lib/content";

/*
 * Plain, functional presentation of the work registry.
 * RESTYLE LATER: these components are deliberately neutral (existing tokens
 * and type only) so the redesign can replace them without touching the data.
 */

export function StatusBadge({ work }: { work: Work }) {
  return (
    <span className="inline-block rounded-full border border-rule px-2.5 py-0.5 font-mono text-[11px] tracking-wide text-muted uppercase">
      {STATUS_LABEL[work.status]}
    </span>
  );
}

export function WorkCard({
  work,
  headingLevel = 2,
  className = "",
}: {
  work: Work;
  headingLevel?: 2 | 3;
  className?: string;
}) {
  const shot = work.shots[0];
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <Link href={`/work/${work.slug}`} className={`group n2s-card block h-full ${className}`}>
      {shot && (
        <Image
          src={shot.src}
          alt=""
          width={shot.width}
          height={shot.height}
          unoptimized
          className="aspect-[16/10] w-full rounded-2xl border border-rule object-cover object-top"
        />
      )}
      <div className={shot ? "mt-5" : ""}>
        <div className="flex flex-wrap items-center gap-3">
          <Heading className="font-display text-2xl transition-colors group-hover:text-accent md:text-3xl">
            {work.title}
          </Heading>
          <StatusBadge work={work} />
        </div>
        <p className="mt-2 text-sm leading-relaxed text-muted">{work.summary}</p>
        <p className="mt-3 font-mono text-xs text-muted">{work.stack.slice(0, 4).join(" · ")}</p>
      </div>
    </Link>
  );
}
