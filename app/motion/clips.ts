/**
 * Short looping clips of each project's real app in use, for the /motion/kinetic stage
 * (the 3D device screen and the car billboard). Recorded from each project's own code,
 * run locally on demo or fixture data; see docs/research/2026-12-motion-intros.md, "App clips".
 *
 * Every clip is 1280x720, 30 fps, silent, and loops: the last frame runs into the first.
 * Projects missing here keep their screenshots:
 * - axa: no demo mode, and running it means touching the live daemon and its home folder.
 * - keyhints: a Windows AutoHotkey tool; running it would take over the real desktop's hotkeys and windows.
 * - family-dashboard: holds real household data and is never shown.
 */
export type AppClip = {
  /** H.264, faststart: plays everywhere. */
  mp4: string;
  /** VP9: smaller, preferred where supported. */
  webm: string;
  /** First frame of the loop, as WebP. */
  poster: string;
  width: number;
  height: number;
  seconds: number;
  /** What the clip shows, for alt text and captions. */
  label: string;
};

const clip = (slug: string, seconds: number, label: string): AppClip => ({
  mp4: `/work/${slug}/clip.mp4`,
  webm: `/work/${slug}/clip.webm`,
  poster: `/work/${slug}/poster.webp`,
  width: 1280,
  height: 720,
  seconds,
  label,
});

export const CLIPS: Partial<Record<string, AppClip>> = {
  still: clip("still", 8, "Still: a tab is picked from the sidebar, then the command bar finds and switches to another open tab."),
  launches: clip("launches", 8, "Launches: a Falcon 9 mission story at liftoff, with the story clock, telemetry and event cards."),
  "morning-brief": clip("morning-brief", 8, "Morning Brief: the web page of a brief built from recorded test data, scrolled through and back."),
  feed: clip("feed", 8.1, "Feed: the home feed switched between cards, grid and compact views."),
};

export const clipFor = (slug: string): AppClip | undefined => CLIPS[slug];
