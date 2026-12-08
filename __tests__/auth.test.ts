import { beforeAll, describe, expect, it } from "vitest";
import {
  SignJWT,
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTVerifyGetKey,
} from "jose";
import {
  ACCESS_HEADER,
  DEV_IDENTITY,
  accessConfig,
  identityFromHeaders,
  verifyAccessJwt,
} from "@/lib/auth";

const ENV = {
  NODE_ENV: "production",
  CF_ACCESS_TEAM_DOMAIN: "n2s-test",
  CF_ACCESS_AUD: "aud-tag-123",
  N2S_ADMIN_EMAILS: "Owner@Example.com, second@example.com",
};
const ISS = "https://n2s-test.cloudflareaccess.com";

type Key = CryptoKey;
let goodKey: Key;
let otherKey: Key;
let keys: JWTVerifyGetKey;

beforeAll(async () => {
  const good = await generateKeyPair("RS256");
  const other = await generateKeyPair("RS256");
  goodKey = good.privateKey;
  otherKey = other.privateKey;
  const jwk = { ...(await exportJWK(good.publicKey)), kid: "k1", alg: "RS256" };
  keys = createLocalJWKSet({ keys: [jwk] });
});

async function sign(
  claims: Record<string, unknown>,
  {
    key = goodKey,
    iss = ISS,
    aud = ENV.CF_ACCESS_AUD,
    exp = "5m",
  }: { key?: Key; iss?: string; aud?: string; exp?: string | number } = {},
) {
  return new SignJWT(claims)
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(iss)
    .setAudience(aud)
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(key);
}

function headers(token?: string) {
  return new Headers(token ? { [ACCESS_HEADER]: token } : {});
}

const b64 = (o: object) =>
  btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("accessConfig", () => {
  it("is null — deny everything — when either required var is missing", () => {
    expect(accessConfig({})).toBeNull();
    expect(accessConfig({ CF_ACCESS_TEAM_DOMAIN: "t" })).toBeNull();
    expect(accessConfig({ CF_ACCESS_AUD: "a" })).toBeNull();
  });

  it("accepts a bare team name, a host or a URL", () => {
    for (const team of ["n2s-test", "n2s-test.cloudflareaccess.com", "https://n2s-test.cloudflareaccess.com/"]) {
      const c = accessConfig({ CF_ACCESS_TEAM_DOMAIN: team, CF_ACCESS_AUD: "a" });
      expect(c?.issuer).toBe(ISS);
      expect(c?.certsUrl).toBe(`${ISS}/cdn-cgi/access/certs`);
    }
  });
});

describe("verifyAccessJwt", () => {
  it("accepts a correctly signed token for this application", async () => {
    const token = await sign({ email: "owner@example.com" });
    expect(await verifyAccessJwt(token, accessConfig(ENV)!, keys)).toEqual({
      email: "owner@example.com",
    });
  });
});

describe("identityFromHeaders", () => {
  it("returns admin for an allowlisted email (case-insensitive)", async () => {
    const token = await sign({ email: "owner@example.com" });
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toEqual({
      email: "owner@example.com",
      name: "owner",
      role: "admin",
    });
  });

  it("returns viewer, not admin, for a valid token outside the allowlist", async () => {
    const token = await sign({ email: "someone@else.com" });
    const id = await identityFromHeaders(headers(token), { env: ENV, keys });
    expect(id?.role).toBe("viewer");
  });

  it("refuses junk in the header", async () => {
    expect(await identityFromHeaders(headers("garbage"), { env: ENV, keys })).toBeNull();
    expect(await identityFromHeaders(headers("a.b.c"), { env: ENV, keys })).toBeNull();
  });

  it("refuses a forged unsigned token (alg: none)", async () => {
    const forged = `${b64({ alg: "none" })}.${b64({
      email: "owner@example.com",
      iss: ISS,
      aud: ENV.CF_ACCESS_AUD,
      exp: Math.floor(Date.now() / 1000) + 600,
    })}.`;
    expect(await identityFromHeaders(headers(forged), { env: ENV, keys })).toBeNull();
  });

  it("refuses a token with a made-up signature", async () => {
    const forged = `${b64({ alg: "RS256", kid: "k1" })}.${b64({
      email: "owner@example.com",
      iss: ISS,
      aud: ENV.CF_ACCESS_AUD,
    })}.c2lnbmF0dXJl`;
    expect(await identityFromHeaders(headers(forged), { env: ENV, keys })).toBeNull();
  });

  it("refuses a token signed by a different key", async () => {
    const token = await sign({ email: "owner@example.com" }, { key: otherKey });
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toBeNull();
  });

  it("refuses an expired token", async () => {
    const token = await sign(
      { email: "owner@example.com" },
      { exp: Math.floor(Date.now() / 1000) - 60 },
    );
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toBeNull();
  });

  it("refuses a token for another Access application (wrong aud)", async () => {
    const token = await sign({ email: "owner@example.com" }, { aud: "someone-elses-app" });
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toBeNull();
  });

  it("refuses a token from another team (wrong iss)", async () => {
    const token = await sign(
      { email: "owner@example.com" },
      { iss: "https://evil.cloudflareaccess.com" },
    );
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toBeNull();
  });

  it("refuses a valid token with no email claim", async () => {
    const token = await sign({ sub: "service-token" });
    expect(await identityFromHeaders(headers(token), { env: ENV, keys })).toBeNull();
  });

  it("fails closed when Access is not configured, even for a valid token", async () => {
    const token = await sign({ email: "owner@example.com" });
    expect(
      await identityFromHeaders(headers(token), { env: { NODE_ENV: "production" }, keys }),
    ).toBeNull();
  });

  it("returns null with no token in production", async () => {
    expect(await identityFromHeaders(headers(), { env: ENV, keys })).toBeNull();
  });

  it("falls back to the dev identity only under next dev with no token", async () => {
    expect(
      await identityFromHeaders(headers(), { env: { NODE_ENV: "development" } }),
    ).toEqual(DEV_IDENTITY);
    expect(
      await identityFromHeaders(headers("garbage"), { env: { NODE_ENV: "development" } }),
    ).toBeNull();
  });
});
