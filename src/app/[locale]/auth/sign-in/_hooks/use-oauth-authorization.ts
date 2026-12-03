"use client";

import { useCallback, useEffect, useState } from "react";
import { authClient } from "@/lib/auth/client";
import { useLocationSearch } from "@/hooks/use-location-search";
import {
  isOAuthVisit,
  mustSignInAgain,
  oauthCallbackUrl,
} from "@/lib/auth/oauth-visit";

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
  const isOAuth = isOAuthVisit(search);
  const [status, setStatus] = useState<OAuthAuthorizationStatus>("idle");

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
    if (!isOAuth || mustSignInAgain(search)) return;
    let cancelled = false;
    (async () => {
      const { data: session } = await authClient.getSession();
      if (session && !cancelled) await continueAuthorization();
    })();
    return () => {
      cancelled = true;
    };
  }, [isOAuth, search, continueAuthorization]);

  return {
    isOAuth,
    status,
    continueAuthorization,
    googleCallbackUrl: isOAuth ? oauthCallbackUrl(search) : undefined,
  };
}
