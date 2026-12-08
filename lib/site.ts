/**
 * Settled site constants (docs/BUILD-PROMPT.md §2.1, §2.4).
 * Copy lives here so it is changed in one place and can be tested.
 */

import { ABOUT } from "./about";

export const SITE = {
  name: "N2S",
  /** Use verbatim. AI deliberately does not appear here (§2.1). */
  positioning: "A software studio for problems that don't have a product yet.",
  email: "adrianalvear09@gmail.com",
  /**
   * The public origin, for canonical URLs, Open Graph and the sitemap.
   * TODO(Adrian): set NEXT_PUBLIC_SITE_URL (e.g. https://n2s.<domain>) at build
   * time once the domain is live. Until then links resolve to localhost.
   */
  url: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  /** Expands to "Nothing to Success" — once, on /studio only (§2.4). */
  expansion: "Nothing to Success",
} as const;

/** Stated below the hero, never in it (§2.1). */
export const SERVICES = [
  {
    title: "Consultation",
    body: "Working out what should be built, and whether it should be built at all.",
  },
  {
    title: "AI development",
    body: "Systems that use models where they earn their place, and conventional code everywhere else.",
  },
  {
    title: "Applications",
    body: "Complete products — design through deployment, owned end to end.",
  },
  {
    title: "Ideation",
    body: "Turning a problem you can describe into something you can use.",
  },
] as const;

export const AUDIENCE = [
  "Founders building something that doesn't exist yet",
  "Established companies whose work has outgrown spreadsheets",
] as const;

/**
 * The founder (§2.4 — studio voice, founder named, no team page).
 * The personal details live in lib/about.ts; blank fields render nothing.
 */
export const FOUNDER = {
  name: ABOUT.name,
  role: "Founder",
  photo: ABOUT.photo,
  bio: ABOUT.bio.join("\n\n"),
} as const;

/**
 * DRAFT COPY — Adrian to confirm before this goes live.
 * These are positioning statements, not claims about past work.
 */
export const PRINCIPLES = [
  {
    title: "You talk to the person building it",
    body: "A small studio taking on a small number of projects. No account managers, no handoffs, nothing lost between the brief and the build.",
  },
  {
    title: "End to end",
    body: "Design through deployment, owned by one team. Nobody hands you a design and wishes you luck.",
  },
  {
    title: "AI where it earns its place",
    body: "Models are used where they genuinely solve the problem, and ordinary code everywhere else. Most software does not need a model, and most models do not need to be visible.",
  },
  {
    title: "Shipped, not demoed",
    body: "The work is judged by what runs, not by what was presented.",
  },
] as const;

/**
 * Hero background video.
 *
 * EMPTY = no video, and the CSS atmosphere is the backdrop instead. To enable
 * one, drop a file at `public/hero.mp4` and set this to "/hero.mp4".
 *
 * The file must be one WE hold rights to — licensed stock (Pexels, Coverr and
 * Mixkit all permit commercial use), footage generated on a tool whose output
 * is ours, or a render of our own work. Never hotlink someone else's CDN.
 */
/**
 * Which hero backdrop to use.
 *   "static"    — no motion at all, the brand mark beside the headline. The
 *                 default; see SITE_MOTION below.
 *   "film"      — the scroll film: glass tiles that assemble into one form as
 *                 you scroll, behind the whole page.
 *   "particles" — a cloud that pours into a form for each service and parts
 *                 around the cursor. Ours.
 *   "coded" — the generated field. A few KB, fully tunable, ours.
 *   "video" — HERO_VIDEO below. Reference footage; dev-only until owned.
 *   "none"  — CSS atmosphere alone.
 */
export const HERO_MODE: "static" | "film" | "particles" | "coded" | "video" | "none" = "static";

/**
 * "static" turns ALL motion off on the public site (Adrian, 2026-12-08: the
 * film did not feel smooth on his machine). No WebGL, no Lenis, no entrances,
 * no drifting atmosphere; native scroll; hover colour changes only. The film
 * code stays in components/film: set HERO_MODE back to "film" to restore it.
 */
export const SITE_MOTION = HERO_MODE !== "static";

export const HERO_VIDEO =
  process.env.NODE_ENV === "production"
    ? "" // Set to "/hero.mp4" once an owned clip is in public/.
    : "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260411_104032_69319010-2458-492b-b04d-b40a5dfa4482.mp4";
export const HERO_POSTER = "";
