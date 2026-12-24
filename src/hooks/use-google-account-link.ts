"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { authClient } from "@/lib/auth/client";

const LINKED_ACCOUNTS_QUERY_KEY = ["auth", "linked-accounts"] as const;

export function useGoogleAccountLink(enabled = true) {
  const t = useTranslations("common");
  const queryClient = useQueryClient();
  const { data: session, refetch: refetchSession } = authClient.useSession();
  const [isLinking, setIsLinking] = useState(false);
  const [isSendingVerification, setIsSendingVerification] = useState(false);
  const [isVerifyingEmail, setIsVerifyingEmail] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const email = session?.user?.email ?? "";
  const isEmailVerified = Boolean(session?.user?.emailVerified);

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

  async function sendVerificationCode() {
    if (!email || isSendingVerification || isEmailVerified) return;
    setIsSendingVerification(true);
    try {
      const result = await authClient.emailOtp.sendVerificationOtp({
        email,
        type: "email-verification",
      });
      if (result?.error) {
        toast.error(t("userMenu.verifyEmailError"));
      } else {
        setVerificationSent(true);
        toast.success(t("userMenu.verifyEmailSent"));
      }
    } catch {
      toast.error(t("userMenu.verifyEmailError"));
    } finally {
      setIsSendingVerification(false);
    }
  }

  async function verifyEmailCode(otp: string): Promise<{ error: string | null }> {
    if (!email || isVerifyingEmail) return { error: null };
    setIsVerifyingEmail(true);
    try {
      const result = await authClient.emailOtp.verifyEmail({
        email,
        otp,
      });
      if (result?.error) {
        return { error: t("verifyEmailDialog.invalidCode") };
      }
      await refetchSession();
      await queryClient.invalidateQueries({ queryKey: LINKED_ACCOUNTS_QUERY_KEY });
      toast.success(t("verifyEmailDialog.success"));
      return { error: null };
    } catch {
      return { error: t("verifyEmailDialog.invalidCode") };
    } finally {
      setIsVerifyingEmail(false);
    }
  }

  async function linkGoogle(callbackURL: string) {
    if (isLinking || isLinked) return;
    if (!isEmailVerified) {
      toast.error(t("userMenu.verifyEmailFirst"));
      return;
    }
    setIsLinking(true);
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL,
      });
      if (result?.error) {
        setIsLinking(false);
        const code = String(
          (result.error as { code?: string }).code ?? "",
        ).toUpperCase();
        toast.error(
          code === "EMAIL_NOT_VERIFIED"
            ? t("userMenu.verifyEmailFirst")
            : t("userMenu.linkGoogleError"),
        );
      }
    } catch {
      setIsLinking(false);
      toast.error(t("userMenu.linkGoogleError"));
    }
  }

  return {
    email,
    isEmailVerified,
    isLinked,
    isLoading: accountsQuery.isLoading,
    isLinking,
    isSendingVerification,
    isVerifyingEmail,
    verificationSent,
    sendVerificationCode,
    verifyEmailCode,
    linkGoogle,
  };
}
