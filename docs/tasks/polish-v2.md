# N2S v2 polish: make it solid and working, then showcase the real work

**Branch:** `v2-polish`, made from `v2`. Read `CLAUDE.md` and `docs/BUILD-PROMPT.md` first. They are the source of truth, and
their hard rules apply: never invent content, people or metrics; keep the orrery on `/hub` only; honour reduced motion;
don't commit to `main`; don't push.

**Why.** Adrian is job hunting. N2S is the front door that shows employers what he has built. An audit on 2026-12-07
(screenshots in `shots/audit/`, including `shots/audit/light-os/`) found:
- The design is polished.
- It shows zero projects: `REAL_WORK` in `lib/content.ts` is empty.
- It reads only as a client studio, with no bio, résumé or links.
- It has real bugs, listed below.

**Voice: both.** Keep the studio front ("N2S", the "we" studio pitch). Add a clear personal layer for hiring:
- a Work section showing his projects;
- an About section about Adrian, with links (GitHub https://github.com/Adrian-Alvear) and a résumé slot.

## 1. Make it solid (do all)
1. **Security** (the audit reproduced these against a production build):
   - Any non-empty `cf-access-jwt-assertion` header unlocks `/hub`, and a forged unsigned JWT makes `/api/me` return admin.
   - Fix: verify the Access JWT with `jose` against the team's JWKS (`https://<team>.cloudflareaccess.com/cdn-cgi/access/certs`), checking `aud` and `iss`. Read the team domain and AUD from env vars, and document them in the README and `.env.example`.
   - Apply this in both the middleware/proxy and `identityFromHeaders`.
   - Fail closed when the env vars are missing.
   - Use an admin email allowlist from env instead of making everyone admin.
   - In `wrangler.jsonc`, set `workers_dev: false` and `preview_urls: false`.
   - Add tests for forged, expired and wrong-aud tokens.
2. **Light-mode bug.** With a light OS theme, the hero headline, CTA and wordmark render near-black on the always-dark film.
   - The film pages must force the dark tokens (or the text must follow the film's scheme). See `shots/audit/light-os/desktop-home.png`.
   - Check every public route in both OS schemes.
3. **Build gates green.** `npm run gates` (test, typecheck, cf-build) must pass:
   - Self-host the fonts with `next/font/local` (files in the repo, with their licenses) so the build never downloads fonts.
   - Fix the lint crash ("Converting circular structure to JSON", from FlatCompat with eslint-config-next 16) with the native flat config, and add lint to the gates.
   - Rename `middleware` to `proxy`, per Next 16's deprecation.
   - Upgrade `next` to a patched 16.x (the audit found next 16.3.4 has critical advisories; fixed in 16.4.5+). Run `npm audit` and fix what's safe.
   - Remember the esbuild trap in `CLAUDE.md`: after lockfile changes, verify with a clean `npm ci`.
4. **SEO and sharing:**
   - `metadataBase` and Open Graph plus Twitter tags, with a generated OG image per page (`opengraph-image.tsx`) in the site's look;
   - favicon and app icons from `public/brand`;
   - `robots.txt`, `sitemap.xml` and a designed 404 page.
5. **Weight and polish:**
   - Compress the ~1 MB brand PNGs (WebP/AVIF, or `next/image`).
   - Fix the two empty grey "MotionPlate" panels: give them real content or remove them. No placeholders.
   - On phone, the glass mark overlaps body text in the "approach" and "contact" sections (`shots/audit/phone-home-scroll-sec-approach.png`, `phone-home-scroll-pct100.png`). Fix that.
   - Add a skip link, and raise the contrast of the muted mono labels to WCAG AA.
6. **Prod-only 404s.** The `/demo/*` pages and the Lab examples 404 in production. Leave the demos dev-only, but make sure no public link points at them.

## 2. Show the real work (facts only, taken from each repo)
Fill `REAL_WORK` (or a new Work registry) with his real projects. Every claim must come from the repo's own
README, CLAUDE.md, docs or git log; read them. Use real screenshots copied from the repos, where they exist:
- **Still** (`~/browser-fx`, GitHub Adrian-Alvear/browser):
  - a calm, keyboard-first browser built as a layer over unmodified, signed Firefox, so Google sign-in and DRM keep working;
  - a Zen-style UI, spaces, a command bar, Optimize.
  - Screenshots: `~/browser-fx/shots`.
- **AXA** (`~/axa`):
  - an orchestrator that runs a team of Claude Code sessions;
  - a live map, an approver policy, an independent review gate, voice and an MCP server.
  - Screenshots: `/tmp/axa-map/axa-agents/map-160x45.png` and `/tmp/axa-map/webstyle/`. Copy them into the repo.
- **feed** (`~/feed`): a personal ranked news feed with free rule-based ranking, stories and trending.
- **launches** (`~/launches`):
  - a 3D story of every orbital launch, with cited physics and official vs reconstructed data;
  - screenshots in `~/launches/docs/screenshots` (or similar).
- **keyhints** (public GitHub Adrian-Alvear/keyhints): an AutoHotkey which-key popup and tiling tool for Windows.
- **Morning Brief** (`~/brief`):
  - a Cloudflare Worker that writes a daily brief to Telegram from pluggable sources;
  - screenshots in `~/brief/shots`.
- **N2S family dashboard** (`main` branch): describe it without any real family data. No names or amounts.

Each project gets:
- a card on Work and on the home page's selected-work area;
- a case-study page `/work/<slug>` with: the problem, what he built, how it works, the stack, key decisions (from the repos' docs, e.g. DECISIONS.md), screenshots, and links;
- status, stated honestly: "in daily use", "prototype", "not deployed yet";
- a slot for a demo video, left empty until one is recorded, with no fake media.

Add an **About** page or section. Use only facts you can verify; leave clearly marked TODOs in the code, not on the page, for what Adrian must supply (bio text, résumé PDF, LinkedIn URL, photo), and list them in the report.

## Verification
- `npm run gates` plus lint must pass.
- Production build (`next build` and `next start`, or the cf-build preview) on port 3300: take desktop 1440x900 and phone 390x844 screenshots of every public route, in both light and dark OS schemes, into `shots/polish/`.
- Look at the screenshots and fix what's wrong.
- Re-run the audit's JWT attack: `/hub` with a junk header must be refused, and `/api/me` with a forged JWT must not return admin.

## Rules
- Commit locally on `v2-polish` in small commits with `git -c user.name="Adrian Alvear" -c user.email=adrianalvear09@gmail.com commit` and the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- Never push, deploy, run `wrangler login`, or create Cloudflare or Supabase resources.
- Never write to the production database.
- Don't commit `shots/audit/`; add it to `.gitignore`. `shots/polish/` can be committed if it's small; otherwise ignore it too.
- Stop the dev or prod server when you're done.
