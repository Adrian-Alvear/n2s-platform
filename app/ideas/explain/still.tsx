import { Frame } from "./frame";
import { work } from "./registry";
import { StillHover, type Spot } from "./still-hover";

/** (c) — Still. Every "underneath" text is quoted from lib/work-data.ts. */
export function StillExplainer() {
  const w = work("still");
  const dec = (t: string) => w.decisions.find((x) => x.title.includes(t))!;
  const spots: Spot[] = [
    { id: "window", label: "The window itself", layer: "both", title: "Loaded at start-up", text: w.howItWorks[0]! },
    { id: "spaces", label: "Spaces", layer: "still", title: dec("Native").title, text: `${w.built[0]} ${dec("Native").body}` },
    { id: "tabs", label: "Vertical tabs", layer: "firefox", title: "Firefox’s own feature", text: w.howItWorks[2]! },
    { id: "command", label: "Command bar", layer: "still", title: "New code", text: w.built[1]! },
    { id: "signin", label: "A sign-in page", layer: "firefox", title: dec("fork").title, text: dec("fork").body },
    { id: "shield", label: "Privacy", layer: "firefox", title: "Policies and prefs", text: w.howItWorks[1]! },
    { id: "update", label: "The engine’s updates", layer: "firefox", title: dec("Verified").title, text: dec("Verified").body },
    { id: "settings", label: "Settings", layer: "still", title: "Every setting is a pref", text: w.built[2]! },
  ];
  return (
    <Frame
      slug="still"
      facts={[
        ["The problem", w.problem],
        [dec("fork").title, dec("fork").body],
        [dec("Native").title, dec("Native").body],
        [dec("Verified").title, dec("Verified").body],
      ]}
    >
      <StillHover spots={spots} />
    </Frame>
  );
}
