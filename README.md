# N2S

A software studio for problems that don't have a product yet.

One application, two faces: a public studio front and an Access-gated operator
hub, sharing a single persistent 3D world.

See **[docs/BUILD-PROMPT.md](docs/BUILD-PROMPT.md)** for the full specification.

## Develop

```bash
npm install
npm run dev          # http://localhost:3000
```

`/hub` is open in development (with no Access header, `next dev` falls back
to an admin identity) and gated by Cloudflare Access in production.

## Access (production)

`/hub` and `/api/me` verify the `cf-access-jwt-assertion` header themselves —
signature against the team's JWKS, `iss`, `aud` and expiry, using `jose`. The
header alone is never trusted. Configure these on the Worker (see
`.env.example`):

| Variable | What |
|---|---|
| `CF_ACCESS_TEAM_DOMAIN` | Zero Trust team, e.g. `myteam` → `https://myteam.cloudflareaccess.com` |
| `CF_ACCESS_AUD` | The Access application's Audience (AUD) tag |
| `N2S_ADMIN_EMAILS` | Comma-separated emails with the admin role |

**Fails closed:** if `CF_ACCESS_TEAM_DOMAIN` or `CF_ACCESS_AUD` is missing,
nobody gets in. Only allowlisted admins pass the `/hub` gate; any other
Access-authenticated user is a `viewer`. `wrangler.jsonc` sets
`workers_dev: false` and `preview_urls: false` so there is no origin that
skips Access.

## Verify

```bash
npm run gates        # lint + test + typecheck + opennext build
```

`npm run cf-build` is the build that matters — plain `next build` passes while
the Cloudflare deploy is broken.

## Deploy

```bash
npm run deploy
```
