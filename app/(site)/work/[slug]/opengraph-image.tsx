import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og";
import { STATUS_LABEL, findWork, publicWork } from "@/lib/content";
import { WORK } from "@/lib/work-data";

export const alt = "A project by Adrian Alvear at N2S";
export const size = OG_SIZE;
export const contentType = OG_CONTENT_TYPE;

export function generateStaticParams() {
  return publicWork(WORK).map((w) => ({ slug: w.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const work = findWork(slug, WORK);
  return ogImage({
    eyebrow: work ? `Work · ${STATUS_LABEL[work.status]}` : "Work",
    title: work?.title ?? "Work",
    subtitle: work?.summary,
  });
}
