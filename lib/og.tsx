import { ImageResponse } from "next/og";
import { INSTRUMENT_SERIF_WOFF_BASE64 } from "./og-font";

/**
 * Open Graph card in the site's look: the void, one warm hairline, the
 * display serif.
 *
 * Satori can't read WOFF2, hence the WOFF copy in assets/og/ (OFL, licence
 * alongside), embedded as base64 in og-font.ts: Workers have no filesystem,
 * and OpenNext may run these handlers at request time.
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
  const serif = Uint8Array.from(atob(INSTRUMENT_SERIF_WOFF_BASE64), (c) => c.charCodeAt(0)).buffer;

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
