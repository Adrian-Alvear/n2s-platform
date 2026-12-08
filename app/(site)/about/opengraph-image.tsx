import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "About Adrian Alvear, founder of N2S";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: "About", title: "Adrian Alvear", subtitle: "Founder of N2S." });
}
