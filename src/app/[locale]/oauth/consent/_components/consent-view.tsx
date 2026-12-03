"use client";

import { useTranslations } from "next-intl";
import { EyeIcon, PencilSimpleIcon, ShieldCheckIcon } from "@phosphor-icons/react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthLoadingScreen } from "@/components/auth/auth-loading-screen";
import { FormError } from "@/components/form/form-error";
import { Button } from "@/components/ui/button";
import { useOAuthConsent } from "../_hooks/use-oauth-consent";

export function ConsentView() {
  const t = useTranslations("scrn-oauth-consent");
  const consent = useOAuthConsent();

  if (consent.failed) {
    return (
      <AuthShell title={t("title")} description={t("description")}>
        <FormError
          title={t("errors.failed.title")}
          description={t("errors.failed.description")}
        />
      </AuthShell>
    );
  }

  if (consent.loading) {
    return <AuthLoadingScreen label={t("status.loading")} />;
  }

  const clientName = consent.client?.name ?? t("cards.client.unknown");

  return (
    <AuthShell title={t("title")} description={t("description")}>
      {consent.submitting && <AuthLoadingScreen label={t("buttons.submitting")} />}

      <p className="font-heading text-base font-semibold break-words">
        {t("cards.client.wants", { client: clientName })}
      </p>

      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">{t("cards.access.title")}</p>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <EyeIcon className="size-4" />
          </span>
          <p className="text-sm break-words">{t("cards.access.read")}</p>
        </div>
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <PencilSimpleIcon className="size-4" />
          </span>
          <p className="text-sm break-words">{t("cards.access.write")}</p>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl bg-muted/60 p-3">
        <ShieldCheckIcon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
        <p className="text-xs text-muted-foreground break-words">{t("cards.privacy")}</p>
      </div>

      <div className="flex flex-col gap-2">
        <Button className="h-11 w-full" disabled={consent.submitting} onClick={consent.allow}>
          {t("buttons.allow")}
        </Button>
        <Button
          variant="outline"
          className="h-11 w-full"
          disabled={consent.submitting}
          onClick={consent.deny}
        >
          {t("buttons.deny")}
        </Button>
      </div>
    </AuthShell>
  );
}
