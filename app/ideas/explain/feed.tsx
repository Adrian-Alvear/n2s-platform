import { FeedScroll } from "./feed-scroll";
import { Frame } from "./frame";
import { work } from "./registry";

/** (e) — Feed. Section captions quoted from lib/work-data.ts. */
export function FeedExplainer() {
  const w = work("feed");
  const dec = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  const captions = [
    w.problem,
    w.built[0]!,
    w.built[0]!,
    w.built[0]!,
    w.built[1]!,
    w.built[2]!,
    dec("Reasons").body,
  ];
  return (
    <Frame
      slug="feed"
      facts={[
        [dec("Free").title, dec("Free").body],
        [dec("hard-coded").title, dec("hard-coded").body],
        ["Refresh", w.howItWorks[1]!],
        ["Your interests", w.howItWorks[2]!],
      ]}
    >
      <FeedScroll captions={captions} />
    </Frame>
  );
}
