import { appIconResponse } from "@/lib/app-icon-response";

export const dynamic = "force-static";

// The other root-level icon path clients and crawlers try when a page
// declares none they can use (the HTML's own icon is a 2000px PNG).
export function GET() {
  return appIconResponse(180);
}
