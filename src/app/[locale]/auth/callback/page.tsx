import { auth } from "@/lib/auth/server";
import { ensureUserSynced } from "@/lib/auth/sync-user";
import { safeOAuthReturnPath } from "@/lib/auth/oauth-visit";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";

// OAuth (Google) lands here after auth.signIn.social() completes. Email/
// password sign-up syncs the user directly in its own action instead (see
// auth/sign-up/actions.ts) — this route only exists to catch the OAuth
// case, which has no other hook we control.
//
// `next` is set only when the Google sign-in happened on behalf of an MCP
// client's authorization request (see src/lib/auth/oauth-visit.ts): the
// user goes back to the sign-in page, query intact, which then resumes
// that authorization instead of opening the app.
export const dynamic = "force-dynamic";

export default async function AuthCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const locale = await getLocale();
  const { next, error } = await searchParams;
  const oauthReturn = safeOAuthReturnPath(next);

  if (error) {
    if (oauthReturn) {
      const separator = oauthReturn.includes("?") ? "&" : "?";
      redirect({
        href: `${oauthReturn}${separator}error=${encodeURIComponent(error)}`,
        locale,
      });
    }
    redirect({
      href: `/auth/sign-in?error=${encodeURIComponent(error)}`,
      locale,
    });
  }

  const { data: session } = await auth.getSession();

  let isNewUser = false;
  if (session?.user?.id) {
    ({ isNewUser } = await ensureUserSynced(session.user.id));
  }

  if (oauthReturn) redirect({ href: oauthReturn, locale });

  redirect({ href: isNewUser ? "/onboarding" : "/", locale });
}
