import type { Metadata } from "next";
import { grotesk } from "../motion/fonts";
import { PROJECTS } from "../motion/projects";
import { RoomEntry } from "./room-entry";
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
  const projects = PROJECTS.map(({ slug, title, summary }) => ({ slug, title, summary }));
  return (
    <main className={`room-page ${grotesk.variable}`}>
      <RoomEntry projects={projects} />
    </main>
  );
}
