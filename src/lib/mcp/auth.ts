import { createMcpAuth, type McpAuth } from "@neon/oauth/mcp";

// The MCP endpoint's OAuth "resource server" side: verifies the access
// tokens Neon Auth's OAuth provider issues to MCP clients (Gemini, Claude,
// ...) and serves the RFC 9728 protected-resource metadata those clients
// read to find the authorization server. Neon Auth itself is the
// authorization server — see docs/mcp.md for the Console setup.
//
// `MCP_RESOURCE_URL` must be byte-for-byte the "MCP server → Server URL"
// configured in the Neon Console: it becomes every token's `aud`, and a
// mismatch rejects every call. Built lazily (not at module load) so a
// missing variable makes the endpoint answer 503 instead of failing
// `next build` for every other route.
let cached: McpAuth | null = null;

export function getMcpAuth(): McpAuth | null {
  if (cached) return cached;

  const baseUrl = process.env.NEON_AUTH_BASE_URL;
  const resource = process.env.MCP_RESOURCE_URL;
  if (!baseUrl || !resource) return null;

  // Advertised as `scopes_supported` in the protected-resource metadata,
  // which is where MCP clients pick the scopes to request. Without
  // `offline_access` Neon Auth issues no refresh token, so the client had
  // to sign in again every time the access token expired — the connector
  // kept "disconnecting". `openid` is what offline_access rides on; the
  // tools only need the token's `sub`, so nothing else is asked for.
  cached = createMcpAuth({ baseUrl, resource, scopesSupported: ["openid", "offline_access"] });
  return cached;
}
