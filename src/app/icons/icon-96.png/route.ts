import { appIconResponse } from "@/lib/app-icon-response";

export const dynamic = "force-static";

// 96×96, one of the sizes MCP clients pick from the server's `icons`.
export function GET() {
  return appIconResponse(96);
}
