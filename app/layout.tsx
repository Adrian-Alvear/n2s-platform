import type { Metadata, Viewport } from "next";
import { SITE } from "@/lib/site";
import { ABOUT } from "@/lib/about";
import { display, numeric, text } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "N2S", template: "%s — N2S" },
  description: "A software studio for problems that don't have a product yet.",
  applicationName: "N2S",
  authors: [{ name: ABOUT.name, url: ABOUT.links.github }],
  openGraph: {
    type: "website",
    siteName: "N2S",
    title: "N2S",
    description: "A software studio for problems that don't have a product yet.",
    locale: "en",
  },
  twitter: {
    card: "summary_large_image",
    title: "N2S",
    description: "A software studio for problems that don't have a product yet.",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#05060a" },
    { media: "(prefers-color-scheme: light)", color: "#f4f6fa" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body
        className={`${display.variable} ${text.variable} ${numeric.variable} n2s-grain`}
      >
        {/* Procedural atmosphere — not video (§8). Phase 2 replaces this
            with the real nebula shader behind the same layer. */}
        <div aria-hidden className="n2s-atmosphere">
          <div className="n2s-aurora" />
        </div>
        {children}
      </body>
    </html>
  );
}
