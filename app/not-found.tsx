import Link from "next/link";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { SITE_MOTION } from "@/lib/site";

export const metadata: Metadata = {
  title: "Not found",
  robots: { index: false },
};

/** The 404, in the site's own chrome so a wrong link still lands somewhere. */
export default function NotFound() {
  return (
    // Same motion switch as the site layout, which this page sits outside.
    <div data-motion={SITE_MOTION ? undefined : "off"} className="relative z-0 flex min-h-dvh flex-col">
      <SiteHeader />
      <main id="content" className="mx-auto w-full max-w-5xl flex-1 px-6 py-24">
        <p className="font-mono text-xs tracking-[0.2em] text-muted uppercase">404</p>
        <h1 className="font-display mt-6 text-5xl leading-[1.05] tracking-[-0.02em] text-balance sm:text-6xl">
          Nothing here — <span className="n2s-em">yet, or anymore.</span>
        </h1>
        <p className="mt-6 max-w-md text-sm leading-relaxed text-muted">
          The page you followed doesn&rsquo;t exist. The work, the studio and a
          way to get in touch are all one click away.
        </p>
        <nav className="mt-10 flex flex-wrap gap-6 font-mono text-xs tracking-wide uppercase">
          <Link href="/" className="n2s-link">Home</Link>
          <Link href="/work" className="n2s-link">Work</Link>
          <Link href="/studio" className="n2s-link">Studio</Link>
          <Link href="/contact" className="n2s-link">Contact</Link>
        </nav>
      </main>
      <SiteFooter />
    </div>
  );
}
