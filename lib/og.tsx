import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

/**
 * Open Graph card in the site's look: the void, one warm hairline, the
 * display serif. Rendered at build time (every route using it is static), so
 * reading the font from disk is safe on Workers.
 *
 * Satori can't read WOFF2, hence the WOFF copy in assets/og/ (OFL, licence
 * alongside).
 */
export const OG_SIZE = { width: 1200, height: 630 };
export const OG_CONTENT_TYPE = "image/png";

const VOID = "#05060a";
const STARLIGHT = "#f4f6fa";
const PLATINUM = "#9aa1af";
const SUNGOLD = "#f0d9a8";

export async function ogImage({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
}) {
  const serif = await readFile(join(process.cwd(), "assets/og/instrument-serif-latin-400-normal.woff"));

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: `radial-gradient(circle at 78% 30%, #16213a 0%, ${VOID} 62%)`,
          color: STARLIGHT,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 22, letterSpacing: 6, color: PLATINUM }}>
          <span style={{ color: STARLIGHT }}>N2S</span>
          <span style={{ width: 48, height: 1, background: SUNGOLD }} />
          <span>{eyebrow.toUpperCase()}</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ fontFamily: "Instrument Serif", fontSize: title.length > 60 ? 64 : 84, lineHeight: 1.04, letterSpacing: -1.5, maxWidth: 1000 }}>
            {title}
          </div>
          {subtitle && (
            <div style={{ fontSize: 26, lineHeight: 1.4, color: PLATINUM, maxWidth: 960 }}>{subtitle}</div>
          )}
        </div>
      </div>
    ),
    {
      ...OG_SIZE,
      fonts: [{ name: "Instrument Serif", data: serif, weight: 400, style: "normal" }],
    },
  );
}
