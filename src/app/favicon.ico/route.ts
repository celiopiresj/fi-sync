import { appIconResponse } from "@/lib/app-icon-response";

export const dynamic = "force-static";

// MCP clients (the connector list in Claude, for instance) and favicon
// crawlers look for /favicon.ico on the server's domain; without it the
// fi-sync connector showed no icon. Served as a small PNG, which every
// current browser and crawler accepts under this name.
export function GET() {
  return appIconResponse(64);
}
