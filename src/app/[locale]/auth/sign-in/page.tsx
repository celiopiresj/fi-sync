"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { ArrowRightIcon } from "@phosphor-icons/react";
import { Link } from "@/i18n/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthDivider } from "@/components/auth/auth-divider";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { AuthLoadingScreen } from "@/components/auth/auth-loading-screen";
import { FormError } from "@/components/form/form-error";
import { isNextRedirectError } from "@/lib/next/is-redirect-error";
import { useZodForm } from "@/lib/form/use-zod-form";
import { signInWithEmail } from "./actions";
import { signInSchema } from "./_schema/schema";
import { resolveAuthErrorKey } from "./_lib/auth-error";
import { useOAuthAuthorization } from "./_hooks/use-oauth-authorization";

export default function SignInPage() {
  const t = useTranslations("scrn-sign-in");
  const [serverError, setServerError] = useState<string | null>(null);
  const [socialErrorCode, setSocialErrorCode] = useState<string | null>(null);
  const oauth = useOAuthAuthorization();
  const providerErrorKey = resolveAuthErrorKey(socialErrorCode) ?? oauth.urlErrorKey;

  const form = useZodForm(signInSchema, {
    defaultValues: {
      email: "",
      password: "",
    },
    onSubmit: async ({ value }) => {
      setServerError(null);
      setSocialErrorCode(null);
      try {
        const result = await signInWithEmail(value, { oauth: oauth.isOAuth });
        if (result?.error) {
          setServerError(result.error);
        } else if (oauth.isOAuth) {
          await oauth.continueAuthorization();
        }
      } catch (err) {
        if (isNextRedirectError(err)) {
          throw err;
        }
        setServerError(t("errors.generic.description"));
      }
    },
  });

  // An expired authorization can't be resumed by signing in again — only
  // the client app can start a new one, so the form would be a dead end.
  if (oauth.status === "expired") {
    return (
      <AuthShell title={t("title")} description={t("oauth.notice")}>
        <FormError
          title={t("errors.oauthExpired.title")}
          description={t("errors.oauthExpired.description")}
        />
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t("title")}
      description={oauth.isOAuth ? t("oauth.notice") : t("description")}
      footer={
        <>
          {t("footer.noAccount")}{" "}
          <Link href="/auth/sign-up" className="font-medium text-primary">
            {t("footer.signUp")}
          </Link>
        </>
      }
    >
      {oauth.status === "continuing" && <AuthLoadingScreen label={t("oauth.continuing")} />}

      {providerErrorKey && (
        <FormError
          title={t(`errors.provider.${providerErrorKey}.title`)}
          description={t(`errors.provider.${providerErrorKey}.description`)}
        />
      )}

      <FormError
        title={t("errors.oauthFailed.title")}
        description={oauth.status === "failed" ? t("errors.oauthFailed.description") : null}
      />

      <GoogleSignInButton
        label={t("buttons.google")}
        callbackURL={oauth.googleCallbackUrl}
        onError={(code) => {
          setServerError(null);
          setSocialErrorCode(code);
        }}
      />

      <AuthDivider label={t("divider")} />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          e.stopPropagation();
          form.handleSubmit();
        }}
        className="flex w-full flex-col gap-4"
      >
        <form.AppField name="email">
          {(field) => (
            <field.TextField
              label={t("fields.email.label")}
              type="email"
              placeholder={t("fields.email.placeholder")}
              autoComplete="email"
            />
          )}
        </form.AppField>

        <form.AppField name="password">
          {(field) => (
            <field.TextField
              label={t("fields.password.label")}
              type="password"
              autoComplete="current-password"
              labelAction={
                <Link
                  href="/auth/forgot-password"
                  className="text-sm font-medium text-primary"
                >
                  {t("buttons.forgotPassword")}
                </Link>
              }
            />
          )}
        </form.AppField>

        <FormError title={t("errors.generic.title")} description={serverError} />

        <form.AppForm>
          <form.SubmitButton
            label={t("buttons.submit")}
            submittingLabel={t("buttons.submitting")}
            className="w-full"
            icon={<ArrowRightIcon className="size-4" />}
          />
        </form.AppForm>
      </form>
    </AuthShell>
  );
}
