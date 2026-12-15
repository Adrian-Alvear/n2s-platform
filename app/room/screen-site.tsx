"use client";

import { useEffect, useRef } from "react";
import type { Project } from "../motion/projects";
import type { AboutInfo } from "./room-entry";
import { SignatureStage } from "./signature";

/**
 * The monitor's site: a small, fully usable version of the real one, as
 * real DOM on the glass (drei Html, CSS 3D). It is laid out at the size the
 * screen has on the viewport when the camera faces it, so the text is set
 * at full resolution, not scaled up. A sidebar holds the studio, the seven
 * projects, About and Contact; a project page shows its K15 live miniature,
 * its name, its one-line summary and "Open the project".
 *
 * Every word comes from lib/work-data.ts (via the lab's PROJECTS),
 * lib/site.ts or lib/about.ts. The idea and much of the layout come from
 * the Night Studio Desk demo (axa/worlds, app/motion/worlds/desk/site.tsx).
 */
export type ScreenPage = "home" | "about" | "contact" | string;

/** The pages in keyboard order: home, the projects, About, Contact. */
export const pageOrder = (projects: { slug: string }[]): ScreenPage[] => ["home", ...projects.map((p) => p.slug), "about", "contact"];

type Props = {
  projects: Project[];
  page: ScreenPage;
  go: (p: ScreenPage) => void;
  about: AboutInfo;
  line: string;
  /** Bumped when the keyboard moves the page: focus follows it. */
  focusKey: number;
  /** The camera has arrived: the miniature may mount (its first paint is heavy). */
  still: boolean;
};

const pad = (n: number) => String(n).padStart(2, "0");

export function ScreenSite({ projects, page, go, about, line, focusKey, still }: Props) {
  const nav = useRef<HTMLElement>(null);
  const k = projects.findIndex((p) => p.slug === page);
  const project = k >= 0 ? projects[k] : undefined;
  useEffect(() => {
    if (!focusKey) return;
    nav.current?.querySelector<HTMLElement>(`[data-page="${page}"]`)?.focus({ preventScroll: true });
  }, [focusKey, page]);
  const item = (p: ScreenPage, label: React.ReactNode) => (
    <button type="button" data-page={p} aria-current={page === p ? "page" : undefined} onClick={() => go(p)}>
      {label}
    </button>
  );
  return (
    <div className="rs-site">
      <aside className="rs-nav" ref={nav}>
        {item("home", <span className="rs-brand">N2S</span>)}
        <p className="rs-label">Work</p>
        <ol>
          {projects.map((p, i) => (
            <li key={p.slug}>{item(p.slug, <><span className="rs-num">{pad(i + 1)}</span> {p.title}</>)}</li>
          ))}
        </ol>
        <ol className="rs-nav-end">
          <li>{item("about", "About")}</li>
          <li>{item("contact", "Contact")}</li>
        </ol>
      </aside>
      <main className="rs-main" data-kind={project ? "project" : page} key={page}>
        {project ? (
          <div className="rs-project">
            <div className="rs-copy">
              <p className="rs-kicker">
                {pad(k + 1)} / {pad(projects.length)}
              </p>
              <h2 className="rs-h">{project.title}</h2>
              <p className="rs-lead">{project.summary}</p>
              {/* A plain link: drei's Html is a separate React root, outside the router. */}
              <a className="rs-open" href={`/motion/${project.slug}`}>
                Open the project →
              </a>
            </div>
            <div className="rs-mini">{still ? <SignatureStage projects={projects} index={k} /> : null}</div>
          </div>
        ) : page === "about" ? (
          <div className="rs-page">
            <p className="rs-kicker">About</p>
            <h2 className="rs-h">{about.name}</h2>
            <p className="rs-lead">{about.role}</p>
            {about.bio.length ? about.bio.map((b, i) => <p key={i}>{b}</p>) : <p className="rs-placeholder">[placeholder] Bio: not written yet (lib/about.ts).</p>}
            <ul className="rs-links">
              <li>
                <a href={about.github}>GitHub</a>
              </li>
              {about.linkedin ? (
                <li>
                  <a href={about.linkedin}>LinkedIn</a>
                </li>
              ) : null}
              {about.resume ? (
                <li>
                  <a href={about.resume}>Résumé</a>
                </li>
              ) : null}
            </ul>
            <p className="rs-fine">
              In the room: the agents on the shelf show sample counts, and the terminal on the monitor is a demo with
              fictional sessions.
            </p>
          </div>
        ) : page === "contact" ? (
          <div className="rs-page">
            <p className="rs-kicker">Contact</p>
            <h2 className="rs-h">Write to the studio.</h2>
            <p className="rs-mail">
              <a href={`mailto:${about.email}`}>{about.email}</a>
            </p>
            <ul className="rs-links">
              <li>
                <a href={about.github}>GitHub</a>
              </li>
            </ul>
          </div>
        ) : (
          <div className="rs-page rs-home">
            <p className="rs-kicker">N2S · Studio</p>
            <h2 className="rs-h rs-h-line">{line}</h2>
            <ol className="rs-list">
              {projects.map((p, i) => (
                <li key={p.slug}>
                  <button type="button" onClick={() => go(p.slug)}>
                    <span className="rs-num">{pad(i + 1)}</span>
                    <span className="rs-list-title">{p.title}</span>
                    <span className="rs-list-summary">{p.summary}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        )}
      </main>
    </div>
  );
}
