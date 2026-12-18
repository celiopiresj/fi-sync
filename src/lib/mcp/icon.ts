import { appIconResponse } from "@/lib/app-icon-response";

const SIZE = 48;

let iconDataUri: Promise<string> | undefined;

// The 48×48 app icon as a data: URI, so an MCP client can show it without
// fetching anything from the app's domain. Rendered once per server
// instance (about 700 bytes), then reused by every request.
export function getMcpIconDataUri(): Promise<string> {
  iconDataUri ??= appIconResponse(SIZE)
    .arrayBuffer()
    .then((png) => `data:image/png;base64,${Buffer.from(png).toString("base64")}`)
    .catch((error: unknown) => {
      iconDataUri = undefined;
      throw error;
    });
  return iconDataUri;
}
