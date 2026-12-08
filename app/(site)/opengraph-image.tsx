import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "N2S — a software studio for problems that don't have a product yet.";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: "Studio", title: "A software studio for problems that don’t have a product yet.", subtitle: "Development-led, end to end." });
}
