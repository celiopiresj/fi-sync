import { getMcpAuth } from "@/lib/mcp/auth";

// RFC 9728 protected-resource metadata for the MCP endpoint — the
// document an MCP client fetches after its first 401 to learn which
// authorization server (Neon Auth) issues tokens for /api/mcp. Served
// unauthenticated by design.
//
// Clients ask for it under /.well-known/oauth-protected-resource (bare
// and path-inserted: .../api/mcp), but the App Router ignores folders
// starting with a dot, so next.config.ts rewrites both here. Built from
// auth.protectedResourceMetadata() rather than @neon/oauth's
// createMetadataHandlers, which matches on the request path and would
// 404 behind the rewrite.

const CORS = { "access-control-allow-origin": "*" };

export function GET() {
  const auth = getMcpAuth();
  if (!auth) return new Response(null, { status: 503 });
  return Response.json(auth.protectedResourceMetadata(), { headers: CORS });
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS,
      "access-control-allow-methods": "GET, OPTIONS",
      "access-control-allow-headers": "*",
    },
  });
}
