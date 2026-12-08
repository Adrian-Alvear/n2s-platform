import { NextResponse, type NextRequest } from "next/server";
import { identityFromHeaders } from "@/lib/auth";

/**
 * The gate (docs/BUILD-PROMPT.md §2.2). Next 16 calls this file `proxy`.
 *
 * Cloudflare Access is the real boundary — it refuses the request before it
 * reaches the Worker. This is defence in depth for the case where the origin
 * is reached some other way: the Access JWT is verified (signature, issuer,
 * audience, expiry) and the caller must be on the admin allowlist. Anything
 * else is a plain 404, so the hub is not even confirmed to exist.
 */
export async function proxy(request: NextRequest) {
  const identity = await identityFromHeaders(request.headers);

  if (identity?.role !== "admin") {
    return new NextResponse("Not found", { status: 404 });
  }

  return NextResponse.next();
}

/** Only /hub is gated. The whole front face stays public. */
export const config = {
  matcher: ["/hub", "/hub/:path*"],
};
