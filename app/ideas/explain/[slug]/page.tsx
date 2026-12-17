import { notFound } from "next/navigation";
import { AxaExplainer } from "../axa";
import { FeedExplainer } from "../feed";
import { KeyhintsExplainer } from "../keyhints";
import { LaunchesExplainer } from "../launches";
import { BriefExplainer } from "../morning-brief";
import { EXPLAINERS, work } from "../registry";
import { StillExplainer } from "../still";

const VIEWS: Record<string, () => React.ReactNode> = {
  axa: AxaExplainer,
  still: StillExplainer,
  "morning-brief": BriefExplainer,
  feed: FeedExplainer,
  launches: LaunchesExplainer,
  keyhints: KeyhintsExplainer,
};

export const dynamicParams = false;
export function generateStaticParams() {
  return EXPLAINERS.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return { title: `${work(slug).title} · Explain` };
}

export default async function ExplainPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const View = VIEWS[slug];
  if (!View) notFound();
  return <View />;
}
