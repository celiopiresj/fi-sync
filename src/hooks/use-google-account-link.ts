"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";

const LINKED_ACCOUNTS_QUERY_KEY = ["auth", "linked-accounts"] as const;

export function useGoogleAccountLink(enabled = true) {
  const t = useTranslations("common");
  const [isLinking, setIsLinking] = useState(false);

  const accountsQuery = useQuery({
    queryKey: LINKED_ACCOUNTS_QUERY_KEY,
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const result = await authClient.listAccounts();
      if (result?.error || !Array.isArray(result?.data)) {
        return [] as { providerId: string }[];
      }
      return result.data as { providerId: string }[];
    },
  });

  const isLinked =
    accountsQuery.data?.some((account) => account.providerId === "google") ??
    false;

  async function linkGoogle(callbackURL: string) {
    if (isLinking || isLinked) return;
    setIsLinking(true);
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL,
      });
      if (result?.error) {
        setIsLinking(false);
        toast.error(t("userMenu.linkGoogleError"));
      }
    } catch {
      setIsLinking(false);
      toast.error(t("userMenu.linkGoogleError"));
    }
  }

  return {
    isLinked,
    isLoading: accountsQuery.isLoading,
    isLinking,
    linkGoogle,
  };
}
