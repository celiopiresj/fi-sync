"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { authClient } from "@/lib/auth/client";
import { useLocationSearch } from "@/hooks/use-location-search";

function noopSubscribe() {
  return () => {};
}

export type OAuthClientInfo = { name: string | null; logoUri: string | null };

// Drives the consent page Neon Auth's OAuth provider redirects to (see
// docs/mcp.md): reads which client is asking from the signed query, then
// answers allow/deny through `oauth2.consent`, which navigates the
// browser back to the client itself. The provider's signed query is
// forwarded by the SDK as-is — never rebuild a consent URL by hand.
export function useOAuthConsent() {
  const search = useLocationSearch();
  const clientId = new URLSearchParams(search).get("client_id");
  const [client, setClient] = useState<OAuthClientInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await authClient.oauth2.publicClient({
          query: { client_id: clientId },
        });
        if (cancelled) return;
        if (error || !data) {
          setFailed(true);
          return;
        }
        const info = data as { client_name?: string; logo_uri?: string };
        setClient({ name: info.client_name ?? null, logoUri: info.logo_uri ?? null });
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  const answer = useCallback(async (accept: boolean) => {
    setSubmitting(true);
    try {
      const result = await authClient.oauth2.consent({ accept });
      if (result?.error) {
        setFailed(true);
        setSubmitting(false);
      }
      // On success the SDK is already navigating back to the client.
    } catch {
      setFailed(true);
      setSubmitting(false);
    }
  }, []);

  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  return {
    // No client_id at all means this page wasn't opened by the provider.
    failed: failed || (hydrated && !clientId),
    loading: !client && !failed && (!hydrated || clientId !== null),
    client,
    submitting,
    allow: () => answer(true),
    deny: () => answer(false),
  };
}
