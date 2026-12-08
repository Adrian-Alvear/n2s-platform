import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "How the N2S studio works";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: "Studio", title: "How N2S works.", subtitle: "Problem first. The smallest thing that proves the answer." });
}
