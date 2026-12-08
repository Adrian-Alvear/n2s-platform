/**
 * The static hero's one image: the N2S mark, on the right where the scroll
 * film's crystal mark used to form (HERO_MODE "static", lib/site.ts).
 *
 * n2s-mark-light.webp is the mark in starlight on a transparent field,
 * derived from design/brand/n2s-icon-bw.png (alpha = inverted luminance),
 * so it sits on the dark hero with no box edge. (Blending the opaque master
 * cannot work: the site's stacking context isolates it from the backdrop.) Wide screens only (lg+), at the right
 * of the hero's column; below that the headline takes the full width. No motion.
 */
export function HeroMark() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-6 hidden -translate-y-1/2 lg:block"
    >
      {/* A plain img: the asset is already a 16 KB WebP, and lazy loading
          means phones, where it is hidden, never fetch it. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/brand/n2s-mark-light.webp"
        alt=""
        width={640}
        height={640}
        loading="lazy"
        decoding="async"
        className="h-auto w-[min(24vw,20rem)] opacity-80"
      />
    </div>
  );
}
