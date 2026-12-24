"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { useLocationSearch } from "@/hooks/use-location-search";
import {
  isOAuthVisit,
  mustSignInAgain,
  oauthCallbackUrl,
} from "@/lib/auth/oauth-visit";
import {
  parseAuthReturnParams,
  resolveAuthErrorKey,
  type AuthProviderErrorKey,
} from "../_lib/auth-error";

export type OAuthAuthorizationStatus = "idle" | "continuing" | "expired" | "failed";

function errorStatus(error: unknown): number | undefined {
  return (error as { status?: number } | null | undefined)?.status;
}

// Resumes an MCP client's authorization (Gemini, Claude, ...) when the
// sign-in page was opened by Neon Auth's OAuth provider: once the user has
// a session — already signed in, or just signed in on this page —
// `oauth2.continue` sends the browser on to the consent page or back to
// the client. The SDK reads the provider's signed query from the URL
// itself. A 400 means the authorization link expired, and only the
// client can start a new one.
export function useOAuthAuthorization() {
  const search = useLocationSearch();
  const { errorCode: urlErrorCode, nestedOAuthPath } = parseAuthReturnParams(search);
  const unwrappedQuery =
    nestedOAuthPath && nestedOAuthPath.includes("?")
      ? nestedOAuthPath.slice(nestedOAuthPath.indexOf("?"))
      : null;
  const effectiveSearch = unwrappedQuery ?? search;
  const isOAuth = isOAuthVisit(effectiveSearch);
  const [status, setStatus] = useState<OAuthAuthorizationStatus>("idle");

  // When a Google OAuth attempt fails during an MCP authorization flow,
  // Neon Auth can bounce back to `/auth/sign-in?next=/auth/sign-in?...&error=...`,
  // wrapping the signed OAuth query inside `next`. Unwrap it back onto
  // `window.location.search` so the user still sees the error AND can
  // immediately sign in with email + password to finish connecting the MCP.
  useEffect(() => {
    if (!unwrappedQuery) return;
    const nextSearch = urlErrorCode
      ? `${unwrappedQuery}&error=${encodeURIComponent(urlErrorCode)}`
      : unwrappedQuery;
    window.history.replaceState(null, "", `${window.location.pathname}${nextSearch}`);
  }, [unwrappedQuery, urlErrorCode]);

  const continueAuthorization = useCallback(async () => {
    setStatus("continuing");
    try {
      const result = await authClient.oauth2.continue({ selected: true });
      if (result?.error) {
        setStatus(errorStatus(result.error) === 400 ? "expired" : "failed");
      }
      // On success the SDK is already navigating away; keep "continuing".
    } catch (error) {
      setStatus(errorStatus(error) === 400 ? "expired" : "failed");
    }
  }, []);

  useEffect(() => {
    if (!isOAuth || mustSignInAgain(effectiveSearch) || urlErrorCode) return;
    let cancelled = false;
    (async () => {
      const { data: session } = await authClient.getSession();
      if (session && !cancelled) await continueAuthorization();
    })();
    return () => {
      cancelled = true;
    };
  }, [isOAuth, effectiveSearch, urlErrorCode, continueAuthorization]);

  const urlErrorKey: AuthProviderErrorKey | null = resolveAuthErrorKey(urlErrorCode);

  return {
    isOAuth,
    status,
    urlErrorKey,
    continueAuthorization,
    googleCallbackUrl: isOAuth ? oauthCallbackUrl(effectiveSearch) : undefined,
  };
}
