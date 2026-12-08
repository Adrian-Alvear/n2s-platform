/**
 * Identity via Cloudflare Access (docs/BUILD-PROMPT.md §2.2, §3).
 *
 * Access sits in front of every /hub route and injects a signed JWT in the
 * `cf-access-jwt-assertion` header. There is no in-app login form, no password
 * and no session table — Access IS the auth.
 *
 * The header is never trusted on its own. Every token is verified here:
 *   - signature against the team's JWKS
 *     (https://<team>.cloudflareaccess.com/cdn-cgi/access/certs),
 *   - `iss` must be that team domain,
 *   - `aud` must be this Access application's audience tag,
 *   - `exp` / `nbf` are enforced by jose.
 *
 * FAIL CLOSED. If CF_ACCESS_TEAM_DOMAIN or CF_ACCESS_AUD is missing, nobody is
 * authenticated, ever — a misconfigured deploy locks the hub rather than
 * opening it. Only `next dev` with no token at all falls back to DEV_IDENTITY.
 *
 * Roles come from N2S_ADMIN_EMAILS (comma-separated). Passing Access proves who
 * someone is; it does not make them the operator.
 */

import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export type Identity = {
  email: string;
  name: string;
  role: "admin" | "viewer";
};

export const ACCESS_HEADER = "cf-access-jwt-assertion";

/** Local dev has no Access in front of it, so fall back to an admin identity. */
export const DEV_IDENTITY: Identity = {
  email: "adrianalvear09@gmail.com",
  name: "Adrian",
  role: "admin",
};

export type AccessConfig = {
  /** https://<team>.cloudflareaccess.com — also the expected `iss`. */
  issuer: string;
  /** The Access application's AUD tag. */
  audience: string;
  certsUrl: string;
  admins: ReadonlySet<string>;
};

type Env = Record<string, string | undefined>;

/**
 * Read the Access settings from the environment. Returns null when either
 * required value is missing, which callers must treat as "deny everything".
 *
 * CF_ACCESS_TEAM_DOMAIN accepts "myteam", "myteam.cloudflareaccess.com" or
 * the full https:// URL.
 */
export function accessConfig(env: Env = process.env): AccessConfig | null {
  const team = env.CF_ACCESS_TEAM_DOMAIN?.trim();
  const audience = env.CF_ACCESS_AUD?.trim();
  if (!team || !audience) return null;

  const host = team
    .replace(/^https?:\/\//, "")
    .replace(/\/.*$/, "")
    .toLowerCase();
  const fullHost = host.includes(".") ? host : `${host}.cloudflareaccess.com`;
  const issuer = `https://${fullHost}`;

  const admins = new Set(
    (env.N2S_ADMIN_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );

  return { issuer, audience, certsUrl: `${issuer}/cdn-cgi/access/certs`, admins };
}

/** One remote key set per certs URL, so keys are fetched once and cached by jose. */
const keySets = new Map<string, JWTVerifyGetKey>();
function remoteKeys(certsUrl: string): JWTVerifyGetKey {
  let keys = keySets.get(certsUrl);
  if (!keys) {
    keys = createRemoteJWKSet(new URL(certsUrl));
    keySets.set(certsUrl, keys);
  }
  return keys;
}

/**
 * Verify an Access token. Returns its email claim, or null for anything that
 * is not a correctly signed, unexpired token for this application.
 *
 * `keys` is injectable for tests; production always uses the team's JWKS.
 */
export async function verifyAccessJwt(
  token: string,
  config: AccessConfig,
  keys: JWTVerifyGetKey = remoteKeys(config.certsUrl),
): Promise<{ email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, keys, {
      issuer: config.issuer,
      audience: config.audience,
      algorithms: ["RS256"],
    });
    const email = typeof payload.email === "string" ? payload.email.trim() : "";
    return email ? { email } : null;
  } catch {
    return null;
  }
}

export type IdentityOptions = {
  env?: Env;
  keys?: JWTVerifyGetKey;
};

/**
 * Resolve the caller's identity from request headers.
 * Returns null unless a verified token is present — never a default, except
 * the dev identity under `next dev` with no token at all.
 */
export async function identityFromHeaders(
  headers: Headers,
  { env = process.env, keys }: IdentityOptions = {},
): Promise<Identity | null> {
  const token = headers.get(ACCESS_HEADER);

  if (!token) {
    return env.NODE_ENV === "development" ? DEV_IDENTITY : null;
  }

  const config = accessConfig(env);
  if (!config) return null; // fail closed

  const verified = await verifyAccessJwt(token, config, keys);
  if (!verified) return null;

  const email = verified.email.toLowerCase();
  return {
    email,
    name: email.split("@")[0],
    role: config.admins.has(email) ? "admin" : "viewer",
  };
}
