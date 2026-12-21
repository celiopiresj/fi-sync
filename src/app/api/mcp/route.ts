import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { withMcpAuth } from "@neon/oauth/mcp/next";
import { runAsUser } from "@/lib/auth/acting-user";
import { getMcpAuth } from "@/lib/mcp/auth";
import { getMcpIconDataUri } from "@/lib/mcp/icon";
import { createFiSyncMcpServer } from "@/lib/mcp/server";
import { isOpenFinanceOwner } from "@/lib/open-finance/access";

// The fi-sync MCP server (Streamable HTTP, stateless). Every request
// needs a Neon Auth OAuth access token issued for MCP_RESOURCE_URL; the
// token's `sub` is the fi-sync user id, and every tool runs as that user
// (see src/lib/auth/acting-user.ts) — any signed-up user can connect, and
// each one only ever reaches their own data, exactly like the screens.

// node:async_hooks (acting user) and Prisma's Neon driver both need the
// Node.js runtime.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The public origin clients see: MCP_RESOURCE_URL's (the URL configured
// in the Neon Console), falling back to the request's own.
function mcpPublicOrigin(request: Request): string {
  try {
    return new URL(process.env.MCP_RESOURCE_URL ?? request.url).origin;
  } catch {
    return new URL(request.url).origin;
  }
}

async function handle(request: Request): Promise<Response> {
  const auth = getMcpAuth();
  if (!auth) return new Response(null, { status: 503 });

  return withMcpAuth(auth, async (authedRequest, result) => {
    // A stateless transport serves exactly one request, so the server and
    // transport are built per request. JSON responses (instead of an SSE
    // stream) make handleRequest resolve only after the tool has run, so
    // the whole call stays inside runAsUser's scope.
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    const server = createFiSyncMcpServer(mcpPublicOrigin(request), await getMcpIconDataUri(), {
      openFinance: isOpenFinanceOwner(result.sub),
    });
    await server.connect(transport);
    return runAsUser(result.sub, () =>
      transport.handleRequest(authedRequest, { authInfo: auth.toAuthInfo(result) }),
    );
  })(request, undefined);
}

export const POST = handle;
export const GET = handle;
export const DELETE = handle;
