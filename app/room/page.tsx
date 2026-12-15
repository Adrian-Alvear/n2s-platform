import type { Metadata } from "next";
import { ABOUT } from "@/lib/about";
import { SITE } from "@/lib/site";
import { grotesk } from "../motion/fonts";
import { PROJECTS } from "../motion/projects";
import { RoomEntry } from "./room-entry";
import { boardLines } from "./unlock";
import whiteboard from "./whiteboard.json";
import "./room.css";

/**
 * "Enter the studio" — a rough room test for the redesign: a low-poly
 * studio corner whose monitor shows the real project list. Not linked, not
 * indexed, not in the sitemap (app/sitemap.ts lists routes explicitly).
 * Project text comes only from lib/work-data.ts, via the lab's PROJECTS.
 */
export const metadata: Metadata = {
  title: "Room",
  robots: { index: false, follow: false },
};

export default function RoomPage() {
  const projects = PROJECTS;
  // The whiteboard: the studio line, verbatim, and the focus from whiteboard.json.
  const board = { line: SITE.positioning, ...boardLines(whiteboard) };
  // About and Contact panels: only what lib/about.ts and lib/site.ts hold.
  const about = {
    name: ABOUT.name,
    role: ABOUT.role,
    bio: [...ABOUT.bio],
    github: ABOUT.links.github,
    linkedin: ABOUT.links.linkedin,
    resume: ABOUT.links.resume,
    email: SITE.email,
  };
  return (
    <main className={`room-page ${grotesk.variable}`}>
      <RoomEntry projects={projects} about={about} board={board} />
    </main>
  );
}
