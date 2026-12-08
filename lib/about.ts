/**
 * About Adrian — the personal layer beside the studio front.
 *
 * Only verifiable facts. Every empty field renders NOTHING on the page (no
 * "coming soon", no placeholder). Fill them in and they appear.
 *
 * TODO(Adrian): supply these. They are listed in the polish report too.
 *   - bio:       two or three short paragraphs in your own words (LinkedIn About is a fine start).
 *   - resume:    drop the PDF at public/adrian-alvear-resume.pdf and set the path below.
 *   - linkedin:  your profile URL.
 *   - photo:     public/brand/adrian.jpg is the one you added in September; replace it if there's a newer one.
 *   - Confirm each project's status line in lib/work-data.ts (they are stated conservatively).
 */
export const ABOUT = {
  name: "Adrian Alvear",
  role: "Founder, N2S",
  photo: "/brand/adrian.jpg",
  /** TODO(Adrian): bio paragraphs. Renders nothing while empty. */
  bio: [] as string[],
  links: {
    github: "https://github.com/Adrian-Alvear",
    /** TODO(Adrian): e.g. "https://www.linkedin.com/in/…". Hidden while empty. */
    linkedin: "",
    /** TODO(Adrian): e.g. "/adrian-alvear-resume.pdf". Hidden while empty. */
    resume: "",
  },
} as const;
