import localFont from "next/font/local";

/*
 * Three roles, no more (docs/BUILD-PROMPT.md §5.3).
 *
 * Self-hosted from app/fonts/ so the build never reaches out to a font CDN.
 * Files are the Latin subsets from Fontsource; each family is SIL OFL 1.1 and
 * its licence sits next to it (app/fonts/LICENSE-*.txt).
 */
export const display = localFont({
  src: "./fonts/instrument-serif-latin-400-normal.woff2",
  weight: "400",
  style: "normal",
  variable: "--font-display",
  display: "swap",
});

export const text = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  variable: "--font-text",
  display: "swap",
});

export const numeric = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  style: "normal",
  variable: "--font-numeric",
  display: "swap",
});
