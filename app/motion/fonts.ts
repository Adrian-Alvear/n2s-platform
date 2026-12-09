import localFont from "next/font/local";

/*
 * Headline font for the /motion look test (F1). Self-hosted like app/fonts.ts
 * so the build never reaches a font CDN. F2 is the site's own Instrument
 * Serif (--font-display), so it needs nothing new.
 * Inter Tight, Latin subset from Fontsource, SIL OFL 1.1
 * (app/fonts/LICENSE-InterTight.txt).
 */
export const grotesk = localFont({
  src: "../fonts/inter-tight-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--mo-grotesk",
  display: "swap",
});
