import { identityFromHeaders } from "@/lib/auth";

export async function GET(request: Request) {
  const identity = await identityFromHeaders(request.headers);

  if (!identity) {
    return Response.json(
      { error: "unauthenticated" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  return Response.json(identity, { headers: { "Cache-Control": "no-store" } });
}
