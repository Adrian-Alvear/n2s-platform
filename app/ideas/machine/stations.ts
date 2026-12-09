/**
 * The five stations of /ideas/machine. Every caption is quoted from copy that
 * already exists in the repo (source noted per line); nothing is written
 * new. Where the repo has no line, the caption is a [placeholder].
 */
export const STATIONS = [
  {
    name: "Conversation",
    title: "From the first conversation",
    body: "We take the problem from the first conversation to the thing that runs.",
    source: "app/(site)/page.tsx — hero",
  },
  {
    name: "Split into tasks",
    title: "A commander",
    body: "Opens a session per project, hands each its work and checks the results.",
    source: "lib/work-data.ts — AXA",
  },
  {
    name: "Build",
    title: "End to end",
    body: "Complete products — design through deployment, owned end to end.",
    source: "lib/site.ts — SERVICES",
  },
  {
    name: "Verify",
    title: "“Done” means checked",
    body: "If a session edits code and tries to finish without running a check, the verify gate sends it back once.",
    source: "lib/work-data.ts — AXA",
  },
  {
    name: "Ship",
    title: "Shipped, not demoed",
    body: "The work is judged by what runs, not by what was presented.",
    source: "lib/site.ts — PRINCIPLES",
  },
] as const;
