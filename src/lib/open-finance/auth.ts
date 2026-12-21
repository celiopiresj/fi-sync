import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { getActingUserId } from "@/lib/auth/acting-user";
import { auth } from "@/lib/auth/server";
import { redirect } from "@/i18n/navigation";
import { isOpenFinanceOwner } from "@/lib/open-finance/access";
import { OpenFinanceError } from "@/lib/open-finance/schema";

export async function requireOpenFinanceOwner(): Promise<string> {
  // The MCP endpoint sets the acting user from a verified OAuth token
  // (src/lib/auth/acting-user.ts). Only the configured owner gets through,
  // exactly like the browser session below.
  const actingUserId = getActingUserId();
  if (actingUserId) {
    if (!isOpenFinanceOwner(actingUserId)) throw new OpenFinanceError("access");
    return actingUserId;
  }

  const { data: session } = await auth.getSession();
  const userId = session?.user?.id;
  if (!userId) {
    redirect({ href: "/auth/sign-in", locale: await getLocale() });
  }
  if (!userId || !isOpenFinanceOwner(userId)) notFound();
  return userId;
}
