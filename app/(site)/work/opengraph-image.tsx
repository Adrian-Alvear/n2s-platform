import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";

export const alt = "Work by Adrian Alvear at N2S";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export default function Image() {
  return ogImage({ eyebrow: "Work", title: "Things Adrian Alvear has built.", subtitle: "A browser, an agent orchestrator, a 3D launch story, a morning brief, and more." });
}
