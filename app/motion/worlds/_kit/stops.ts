import { ABOUT } from "@/lib/about";
import { SERVICES, SITE } from "@/lib/site";
import { PROJECTS, type Project } from "../../projects";

/**
 * The places every World demo visits, in order: the intro line, one stop per
 * public project, About, Contact. Every word comes from the site's own copy
 * (lib/site.ts, lib/about.ts, the contact page) or lib/work-data.ts through
 * PROJECTS; nothing here is written fresh.
 */
export type Stop =
  | { kind: "intro"; key: "intro"; label: string; title: string; line: string }
  | { kind: "project"; key: string; label: string; n: number; project: Project }
  | { kind: "about"; key: "about"; label: string; title: string; role: string; services: { title: string; body: string }[] }
  | { kind: "contact"; key: "contact"; label: string; title: string; line: string; email: string };

/** The contact page's own sentence (app/(site)/contact/page.tsx). */
export const CONTACT_LINE =
  "Tell us what you’re trying to build, or what isn’t working. Enough detail to reply usefully is plenty.";

export const STOPS: Stop[] = [
  { kind: "intro", key: "intro", label: SITE.name, title: SITE.name, line: SITE.positioning },
  ...PROJECTS.map((project, i) => ({ kind: "project" as const, key: project.slug, label: project.title, n: i + 1, project })),
  {
    kind: "about",
    key: "about",
    label: "About",
    title: ABOUT.name,
    role: ABOUT.role,
    services: SERVICES.map((s) => ({ title: s.title, body: s.body })),
  },
  { kind: "contact", key: "contact", label: "Contact", title: "Contact", line: CONTACT_LINE, email: SITE.email },
];

export const PROJECT_COUNT = PROJECTS.length;
/** Index of the first project stop. */
export const FIRST_PROJECT = 1;
export const pad = (n: number) => String(n).padStart(2, "0");
