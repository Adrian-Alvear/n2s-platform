import type { Work } from "./content";

/**
 * The work registry. Order here is the order on the site.
 *
 * Every statement is taken from the project's own repo; the source is noted
 * above each record. Screenshots are real captures copied from those repos
 * (public/work/<slug>/). Where a repo has no screenshots, `shots` is empty and
 * nothing is drawn in their place. Status wording is conservative on purpose —
 * Adrian should confirm each one (see the TODO in lib/about.ts).
 */
export const WORK: Work[] = [
  /* Source: ~/browser-fx README.md, CLAUDE.md, docs/PLAN.md, git log. */
  {
    slug: "still",
    title: "Still",
    summary:
      "A calm, keyboard-first browser built as a layer over the official, Mozilla-signed Firefox, so Google sign-in, banks and DRM keep working.",
    year: 2026,
    status: "working",
    statusNote: "Portable Windows build and a Mac app build. No installer yet.",
    problem:
      "An earlier Electron version of the browser was blocked by Google sign-in, because Google rejects embedded and Electron browsers. Compiling Firefox from source was ruled out: a build takes hours, around 40 GB of disk and more memory than the machine had.",
    built: [
      "A Zen-style vertical sidebar with spaces (Ctrl+1…9), each with its own tabs and a grid of pinned Essentials.",
      "A centred command bar for URLs, search, open tabs, history and bookmarks, with search-engine keywords.",
      "Its own home page (clock, search, shortcuts, widgets) and settings page, where every setting is a Firefox pref.",
      "Optimize: one button that clears the cache, frees unused memory and puts tabs idle for 5+ minutes to sleep, and says what it freed.",
      "A Windows launcher with its own taskbar identity and icons, and a Mac app build.",
    ],
    howItWorks: [
      "Firefox's AutoConfig runs a loader at start-up with chrome privileges; it registers the layer's own chrome:// package and loads the UI modules and stylesheet into each window.",
      "Enterprise policies switch telemetry off and force-install uBlock Origin; Enhanced Tracking Protection runs in strict mode.",
      "Vertical tabs, split view, picture-in-picture, the password manager and import are Firefox's own features, enabled by prefs and restyled.",
      "Pure logic (spaces, settings schema, search, home) lives in unit-tested modules; Firefox downloads are pinned and verified against GPG-signed checksums.",
    ],
    stack: ["Firefox 161 (official build)", "Privileged JavaScript modules", "CSS", "C#", "Python", "node:test"],
    decisions: [
      {
        title: "A layer, not a fork",
        body: "Nothing in Firefox is modified — no source build, no edits to omni.ja. Google and the banks see plain Firefox, and Firefox's own updater keeps the engine patched while the layer survives updates.",
      },
      {
        title: "Native first",
        body: "Where Firefox already has a feature, it is styled rather than rebuilt; only spaces, the look, the home page and settings are new code.",
      },
      {
        title: "Verified downloads",
        body: "The Firefox builds the layer is packaged with are pinned versions, checked against Mozilla's GPG-signed SHA512SUMS.",
      },
    ],
    shots: [
      {
        src: "/work/still/main.webp",
        alt: "Still's window: a dark sidebar with a space called Personal and its tabs, next to a page titled Reading list.",
        width: 1280,
        height: 820,
        caption: "The sidebar with a space and its tabs (scripted capture with test pages).",
      },
      {
        src: "/work/still/command-bar.webp",
        alt: "The command bar centred over the page, showing a search suggestion and an open tab to switch to.",
        width: 1280,
        height: 820,
        caption: "The command bar: search, or switch to an open tab in another space.",
      },
      {
        src: "/work/still/home.webp",
        alt: "Still's home page in dark mode: a large clock, a search field and a shortcuts row.",
        width: 1280,
        height: 820,
        caption: "The home page.",
      },
    ],
    links: [],
    visibility: "public",
    featured: true,
  },

  /* Source: ~/axa README.md (Control, How it works, Independent review, Voice). */
  {
    slug: "axa",
    title: "AXA",
    summary:
      "An orchestrator for Claude Code: one terminal hub for every session, and a commander session that runs the others.",
    year: 2026,
    status: "in-use",
    statusNote: "Runs Adrian's own Claude Code sessions. Open source on GitHub.",
    problem:
      "Claude Code work spread across many sessions, chats and projects has no single place to see what each one is doing, which one is waiting for an answer, or to hand work across them.",
    built: [
      "A terminal hub: live lanes for every session with what it is doing, what needs you and what failed, plus tabs for sessions, past chats, agents and projects.",
      "A commander: one Claude session with its own tools (list, read, send, give a goal, open, close, link, review) that opens a session per project, hands each its work and checks the results.",
      "A permission policy and approver: safe steps are approved, dangerous ones refused, and only one-way doors — shipping to main, deploying, publishing, accounts, spending — wait for you.",
      "An independent review gate: a separate, read-only reviewer that runs the project's own checks at milestones, with a fixer loop.",
      "A voice narrator that reads out what needs you and what finished, by priority, with stale news dropped; plus a web console and a daily brief.",
    ],
    howItWorks: [
      "A local daemon (127.0.0.1, token required) serves the hub, an HTTP API, the web console and a live event stream.",
      "Each session runs in tmux on AXA's own socket, so quitting the hub or restarting the daemon leaves sessions running.",
      "Statuses come from Claude Code's hook events — needs you, working, failed, usage-limited, exited — not from guessing at the screen.",
      "It ships as a Claude Code plugin: agents, skills, hooks and the commander's MCP tools.",
    ],
    stack: ["Node.js", "tmux", "Claude Code hooks and plugins", "MCP", "Kokoro TTS (optional)"],
    decisions: [
      {
        title: "Only one-way doors wait for you",
        body: "Reversible, local steps are approved automatically; anything that ships, deploys, publishes or spends stops in the approval bar. If the approver can't be reached, only local reversible steps go through.",
      },
      {
        title: "“Done” means checked",
        body: "If a session edits code and tries to finish without running a check, the verify gate sends it back once.",
      },
      {
        title: "Review by someone else",
        body: "The reviewer is a separate headless session with its own prompt. It is read-only: it reads, diffs and runs the checks, and never edits, pushes or browses.",
      },
      {
        title: "Sessions survive everything",
        body: "tmux on a private socket means a crash or restart of the hub never kills work in progress, and after a reboot sessions resume their chat.",
      },
    ],
    shots: [
      {
        src: "/work/axa/control.webp",
        alt: "AXA's Control screen in a terminal: global status, live session lanes, a session waiting on approval, the commander box, agents at work and a log.",
        width: 1384,
        height: 789,
        caption: "The Control screen, rendered with test sessions.",
      },
      {
        src: "/work/axa/control-busy.webp",
        alt: "AXA's Control screen with many sessions working, one failed with an API error and two waiting for approval.",
        width: 1384,
        height: 789,
        caption: "The same screen under load, with test sessions.",
      },
    ],
    links: [{ label: "Source on GitHub", href: "https://github.com/Adrian-Alvear/axa" }],
    visibility: "public",
    featured: true,
  },

  /* Source: ~/launches README.md, docs/HANDOFF.md, docs/BRIEF.md. */
  {
    slug: "launches",
    title: "Launches",
    summary:
      "Every orbital launch of the past year and everything upcoming, as a cinematic 3D story — with official and reconstructed data labelled apart.",
    year: 2026,
    status: "not-deployed",
    statusNote: "Complete through v7; cited data for more vehicles is on a branch. Deploying is still to do.",
    problem:
      "Follow any orbital launch, past or upcoming, as a story you can scroll through — from its real pad through each flight event — without ever passing off a reconstruction as telemetry.",
    built: [
      "A globe of launch sites with a live countdown to the next launch.",
      "A scroll-driven mission story: each step is a flight event that drives the 3D scene, from liftoff through staging to booster landing where one happened.",
      "“Official” and “Reconstructed” labels everywhere: event times copied from a launch's official timeline are marked Official; trajectories, altitude, speed and typical times are marked Reconstructed.",
      "Cited stage data per vehicle. With the latest set (on a branch), 751 of the 796 launches in the snapshot are simulated; the rest play from keyframes.",
    ],
    howItWorks: [
      "Launch data is a snapshot from Launch Library 2 (The Space Devs), refreshed in about nine requests to stay inside the free tier.",
      "A physics simulation flies each vehicle using stage masses, thrust and Isp; every number has a cited source or an “est.” mark saying how it was derived.",
      "Official timeline times are kept verbatim; a plan check validates every launch's reconstructed flight plan.",
      "Imagery is NASA (public domain) and Sentinel-2 cloudless; coastlines are Natural Earth.",
    ],
    stack: ["Next.js", "TypeScript", "three.js", "react-three-fiber", "Launch Library 2"],
    decisions: [
      {
        title: "Nothing is presented as telemetry",
        body: "The split between official and reconstructed data is shown on every figure, so a simulated altitude can never be mistaken for a measured one.",
      },
      {
        title: "Estimates over a synthesized fallback",
        body: "Where a stage mass isn't published, it is derived from the cited thrust, Isp and burn time — the same quantities the simulation pins — and labelled “est.”",
      },
      {
        title: "One profile per rocket variant",
        body: "Labels, sources and typical-time statistics stay per rocket instead of pooling different vehicles, and adding a variant is one table entry.",
      },
    ],
    shots: [
      {
        src: "/work/launches/globe.webp",
        alt: "A dark 3D globe with launch sites labelled, a countdown to the next launch and a strip of upcoming launches.",
        width: 1440,
        height: 900,
        caption: "The globe with the next launch's countdown.",
      },
      {
        src: "/work/launches/liftoff.webp",
        alt: "The Space Launch System on its pad at liftoff, with an ascent profile marked Simulated and event cards marked Official.",
        width: 1440,
        height: 900,
        caption: "Artemis II at liftoff: official event times beside a simulated ascent.",
      },
      {
        src: "/work/launches/booster-landing.webp",
        alt: "A Falcon 9 booster landing step in the mission story.",
        width: 1440,
        height: 900,
        caption: "A Falcon 9 booster's return, reconstructed.",
      },
    ],
    links: [],
    visibility: "public",
    featured: true,
  },

  /* Source: ~/brief README.md, DECISIONS.md, shots/, git log. */
  {
    slug: "morning-brief",
    title: "Morning Brief",
    summary:
      "A Cloudflare Worker that writes a short morning note from sources you pick and sends it to Telegram and a private web page.",
    year: 2026,
    status: "not-deployed",
    statusNote: "Runs under wrangler dev against live public sources; not deployed yet.",
    problem:
      "A morning summary has to be read on a phone in one glance, cost nothing to run, and still go out when one of its sources is down.",
    built: [
      "Pluggable sources: weather, calendar (private ICS links), RSS news, the next rocket launch, yesterday's GitHub activity, and an overnight report pushed by AXA.",
      "Claude writes the brief; a plain template brief is always the fallback, so it also works with no API key at all.",
      "Delivery to Telegram (split cleanly under the 4,096-character limit) and to a token-protected web page with the full detail, plus JSON for widgets.",
      "A cost log: every Claude-written brief records its model, tokens and cost.",
    ],
    howItWorks: [
      "One Worker with a Cron Trigger and KV for state. It wakes every 15 minutes and sends at the first run after the chosen local time, so daylight saving never shifts it.",
      "Sources run in parallel, each with its own timeout; one that fails becomes a “couldn't reach X” line and the rest still goes out.",
      "Claude gets the source data as JSON and is told to use only that; the code then checks every link in its output against the sources' URLs and strips any that don't match.",
      "Claude and the template write the same small Markdown subset, which two renderers turn into page HTML and Telegram HTML, escaping everything.",
    ],
    stack: ["Cloudflare Workers", "KV", "Cron Triggers", "TypeScript", "Anthropic SDK", "Telegram Bot API", "Vitest"],
    decisions: [
      {
        title: "Workers, not a server",
        body: "Anyone can run their own copy for free, with no machine to keep alive and no shared server holding other people's data.",
      },
      {
        title: "KV, not D1",
        body: "The state is a handful of keys that never need querying or joining, so there is no schema and no migrations.",
      },
      {
        title: "Telegram, not WhatsApp",
        body: "A Telegram bot is free and takes one message to set up; a WhatsApp bot needs a business account, approved templates and per-conversation fees.",
      },
      {
        title: "AXA pushes, the Worker doesn't pull",
        body: "AXA runs behind NAT, so it posts its report with a shared secret instead of the Worker reaching in through a tunnel.",
      },
    ],
    shots: [
      {
        src: "/work/morning-brief/telegram.webp",
        alt: "A Telegram message from the Morning Brief bot: a greeting with the weather, a top three, then short weather, AXA, news and launch sections.",
        width: 888,
        height: 1482,
        caption: "A template brief (no API key) from a local run against live public sources.",
      },
    ],
    links: [],
    visibility: "public",
    featured: true,
  },

  /* Source: ~/feed README.md, docs/HANDOFF.md, git log. No screenshots in the repo. */
  {
    slug: "feed",
    title: "Feed",
    summary:
      "A personal news feed made only from sources he chooses, ranked by free, explainable rules, with stories and a trending view.",
    year: 2026,
    status: "not-deployed",
    statusNote: "Runs locally on an embedded database; the hosted setup is documented but not done.",
    problem:
      "One feed made only from chosen sources — RSS, YouTube channels, GitHub users and blogs with no RSS — ranked by what matters to him, without paying a model to do the ranking.",
    built: [
      "Free ranking: a 0–100 score per item from boost and bury terms, the source's priority, and words shared with items opened or saved. Every item can say why it is in the feed.",
      "Time first: relevance halves every two days of age, so the top of the feed is what matters now.",
      "Stories: items covering the same news are grouped, and stories covered by three or more sources are marked.",
      "Trending: a pooled index per topic from free platforms — Hacker News, Wikipedia page views, Bluesky, Hugging Face, Lobsters — each compared with its own usual level.",
      "A reader view, a one-at-a-time catch-up mode with swipes on the phone and arrow keys on the Mac, and a weekly recap.",
      "Optional: with an API key, Claude writes a one-line summary and score per item instead.",
    ],
    howItWorks: [
      "A Next.js app with a fetcher per source type and Drizzle over Postgres — an embedded PGlite database locally, a hosted Postgres when deployed.",
      "Sources refresh every 30 minutes while the app is open; every source and step has a deadline, so a hung one is reported instead of blocking the refresh.",
      "“Your interests” is a vocabulary learned from the data, not a list written into the code.",
    ],
    stack: ["Next.js", "TypeScript", "Drizzle ORM", "PGlite / Postgres", "Mozilla Readability"],
    decisions: [
      {
        title: "Free by default, AI optional",
        body: "Ranking runs on rules and learned signals at no cost; Claude-written summaries are a switch, not a requirement.",
      },
      {
        title: "No hard-coded content",
        body: "Every built-in list of words, brands and interests was removed; what the feed knows about him is learned, shown with where each word came from, and removable.",
      },
      {
        title: "Reasons come only from what ranked it",
        body: "“Why am I seeing this?” is built from the actual scoring factors; when nothing matched, it says so rather than inventing a reason.",
      },
      {
        title: "A fresh parser per feed",
        body: "A refresh that never finished was traced to one shared feed parser poisoned by a single bad page. Each feed now gets its own parser, and HTML is rejected before parsing.",
      },
    ],
    shots: [],
    links: [],
    visibility: "public",
    featured: false,
  },

  /* Source: github.com/Adrian-Alvear/keyhints README.md. No screenshots in the repo. */
  {
    slug: "keyhints",
    title: "keyhints",
    summary:
      "A which-key popup and tmux-style window manager for Windows, written in AutoHotkey v2.",
    year: 2026,
    status: "working",
    statusNote: "Runs from source; it does not start at login yet. Open source on GitHub.",
    problem:
      "Keyboard shortcuts only help once you know them. keyhints shows the next keys when you pause, so you learn them by using them — and fast typists never see it.",
    built: [
      "A which-key popup (Alt+Q) that lists the next keys, including keys for the app you are in (Firefox, Windows Terminal and File Explorer so far).",
      "A tmux-style window manager: snap, tile, swap, resize and move windows between displays from the keyboard, with four layouts to cycle through.",
      "Undo for the last 20 window changes, and a focus outline that follows the active window.",
    ],
    howItWorks: [
      "Menu pages are plain objects; an entry's action is a function, another page, or a page built when opened (the window list).",
      "Placement compensates for the invisible border around Windows 10/11 windows, so tiled windows sit flush.",
      "A harmless key is sent while Alt is held, so Firefox doesn't open its menu bar when Alt is released.",
    ],
    stack: ["AutoHotkey v2", "Windows 10/11"],
    decisions: [
      {
        title: "Nothing moves on its own",
        body: "Windows change only when you press a key; there is no automatic tiling.",
      },
      {
        title: "Three small files to change",
        body: "Timing and colours, the popup's contents, and the direct hotkeys each live in one file.",
      },
    ],
    shots: [],
    links: [{ label: "Source on GitHub", href: "https://github.com/Adrian-Alvear/keyhints" }],
    visibility: "public",
    featured: false,
  },

  /*
   * Source: n2s-platform `main` branch README.md and dashboard/CLAUDE.md, and
   * docs/BUILD-PROMPT.md §6 and §11. The real ledger holds family data: no
   * names, amounts or screenshots, ever.
   */
  {
    slug: "family-dashboard",
    title: "N2S family dashboard",
    summary:
      "A private dashboard for a household — shared budget and spending, and a news page — live on Cloudflare Workers.",
    year: 2026,
    status: "in-use",
    statusNote:
      "Live and used by the household. It holds real family data, so it is described here without screenshots.",
    problem:
      "A household needed one place to log shared spending against monthly budgets by category, and to read its own news, behind a sign-in it didn't have to manage.",
    built: [
      "A household budget: entries by member and category, monthly budgets per category, and the full spending history.",
      "Bilingual where it matters: the household's categories are in Spanish.",
      "Recurring-cost detection that recovers a household's monthly commitments from six months of ledger history.",
      "A news page that fetches RSS and Google News searches, parses them on the server and pulls each article's preview image.",
      "Admin and viewer roles, with sign-in handled by Cloudflare Access.",
    ],
    howItWorks: [
      "Next.js App Router on Cloudflare Workers via OpenNext, with Supabase Postgres for the ledger.",
      "Cloudflare Access sits in front and passes a signed identity; there is no login form and no password table.",
      "Every push to the main branch deploys automatically.",
    ],
    stack: ["Next.js", "Cloudflare Workers", "OpenNext", "Supabase (Postgres)", "Cloudflare Access", "Tailwind CSS", "shadcn/ui", "Recharts"],
    decisions: [
      {
        title: "Workers, not Pages",
        body: "Workers have Cron Triggers and Pages doesn't, and scheduled work — digests, feed refreshes — depends on that.",
      },
      {
        title: "Access is the auth",
        body: "Identity comes from Cloudflare Access, so the app has no in-app login, password or session table to secure.",
      },
      {
        title: "Where it goes next",
        body: "A rebuild is planned that replaces the panel-based budget screen with an assistant that answers the question you ask, with every figure computed by tested code rather than a model.",
      },
    ],
    shots: [],
    links: [],
    visibility: "public",
    featured: false,
  },
];
