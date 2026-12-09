import type { Finish, Shape } from "./sculpture-section";

/** Each project's sculpture from the kit (round 8, reused in round 9). */
export const LOOK: Record<string, { shape: Shape; finish: Finish }> = {
  still: { shape: "blob", finish: "pearl" },
  axa: { shape: "slabs", finish: "chrome" },
  launches: { shape: "ribbon", finish: "particles" },
  "morning-brief": { shape: "blob", finish: "irid" },
  feed: { shape: "ribbon", finish: "glass" },
  keyhints: { shape: "slabs", finish: "clay" },
  "family-dashboard": { shape: "ribbon", finish: "particlesClay" },
};
export const FALLBACK_LOOK = { shape: "ribbon", finish: "clay" } as const;
export const lookFor = (slug: string) => LOOK[slug] ?? FALLBACK_LOOK;
