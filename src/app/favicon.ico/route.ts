import { appIconResponse } from "@/lib/app-icon-response";
import { pngToIco } from "@/lib/ico";

export const dynamic = "force-static";

const SIZE = 48;

// MCP clients (Gemini's and Claude's connector lists) and favicon crawlers
// look for /favicon.ico on the server's domain. Served as a real ICO (the
// 48px logo PNG inside an ICO container) so the bytes match the
// `image/x-icon` type — a PNG under this name was served as
// `image/vnd.microsoft.icon`, which strict fetchers reject.
export async function GET() {
  const png = new Uint8Array(await appIconResponse(SIZE).arrayBuffer());
  return new Response(pngToIco(png, SIZE), {
    headers: { "Content-Type": "image/x-icon" },
  });
}
