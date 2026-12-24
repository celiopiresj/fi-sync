"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { usePathname, useRouter, Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { authClient } from "@/lib/auth/client";
import { PageHeader } from "@/components/screen/page-header";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ArrowsClockwiseIcon,
  BankIcon,
  CalculatorIcon,
  CaretRightIcon,
  ChartBarIcon,
  ChartPieSliceIcon,
  EnvelopeSimpleIcon,
  GlobeIcon,
  GoogleLogoIcon,
  MoonIcon,
  SignOutIcon,
  SunIcon,
  TagIcon,
  TelegramLogoIcon,
  TrendUpIcon,
  UsersThreeIcon,
  type IconProps,
} from "@phosphor-icons/react";
import type { ComponentType, ReactNode } from "react";
import { useGoogleAccountLink } from "@/hooks/use-google-account-link";
import { VerifyEmailDialog } from "@/components/auth/verify-email-dialog";
import type { MoreOverview } from "../_types/types";

const themeValues = ["light", "dark", "system"] as const;

type RowProps = {
  icon: ComponentType<IconProps>;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
};

function RowIcon({ icon: Icon }: { icon: ComponentType<IconProps> }) {
  return (
    <span
      aria-hidden="true"
      className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground"
    >
      <Icon className="size-5" />
    </span>
  );
}

function RowContent({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 text-left">
      <span className="break-words text-[15px] leading-snug font-medium text-foreground">
        {title}
      </span>
      {subtitle && (
        <span className="break-words text-[13px] leading-snug text-muted-foreground">
          {subtitle}
        </span>
      )}
    </div>
  );
}

function NavRow({ icon, title, subtitle, href }: RowProps & { href: string }) {
  return (
    <Link
      href={href}
      className="flex min-h-16 items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-muted/30 active:bg-muted/60"
    >
      <RowIcon icon={icon} />
      <RowContent title={title} subtitle={subtitle} />
      <CaretRightIcon aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

type MoreViewProps = {
  overview: MoreOverview;
  openFinanceEnabled?: boolean;
};

export function MoreView({ overview, openFinanceEnabled = false }: MoreViewProps) {
  const t = useTranslations("scrn-more");
  const tOpenFinance = useTranslations("scrn-open-finance");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();

  // theme/locale are only knowable after mount — see AccountMenu's own
  // comment for why this guard exists (server/client must agree on the
  // first render or React throws a hydration mismatch).
  const [mounted, setMounted] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);
  const activeTheme = mounted ? (theme ?? "system") : "system";
  const googleLink = useGoogleAccountLink(mounted);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/auth/sign-in");
  }

  const recurrencesSubtitle = [
    t("rows.recurrences.active", { count: overview.activeRecurrencesCount }),
    overview.recurrencesNeedingExtensionCount > 0
      ? t("rows.recurrences.needsExtension", {
          count: overview.recurrencesNeedingExtensionCount,
        })
      : null,
  ]
    .filter((part): part is string => Boolean(part))
    .join(" · ");

  return (
    <div className="mx-auto flex max-w-350 flex-col gap-7">
      <PageHeader title={t("title")} />

      <div className="flex flex-col gap-2.5">
        <span className="px-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {t("groups.planning")}
        </span>
        <Card className="gap-0 divide-y divide-border/70 py-0">
          <NavRow
            icon={ChartPieSliceIcon}
            title={t("rows.budgets.title")}
            subtitle={t("rows.budgets.subtitle", { count: overview.overBudgetCount })}
            href="/budgets"
          />
          <NavRow icon={TrendUpIcon} title={t("rows.projections.title")} href="/projections" />
          <NavRow icon={ChartBarIcon} title={t("rows.spending.title")} href="/spending" />
          <NavRow
            icon={CalculatorIcon}
            title={t("rows.cardPayoff.title")}
            subtitle={t("rows.cardPayoff.subtitle")}
            href="/cards/payoff"
          />
          <NavRow
            icon={ArrowsClockwiseIcon}
            title={t("rows.recurrences.title")}
            subtitle={recurrencesSubtitle}
            href="/recurrences"
          />
        </Card>
      </div>

      <div className="flex flex-col gap-2.5">
        <span className="px-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {t("groups.records")}
        </span>
        <Card className="gap-0 divide-y divide-border/70 py-0">
          <NavRow icon={TagIcon} title={t("rows.categories.title")} href="/categories" />
          <NavRow icon={UsersThreeIcon} title={t("rows.people.title")} href="/people" />
        </Card>
      </div>

      <div className="flex flex-col gap-2.5">
        <span className="px-1.5 text-xs font-semibold tracking-wider text-muted-foreground uppercase">
          {t("groups.account")}
        </span>
        <Card className="gap-0 divide-y divide-border/70 py-0">
          {openFinanceEnabled && (
            <NavRow
              icon={BankIcon}
              title={tOpenFinance("title")}
              subtitle={tOpenFinance("subtitle")}
              href="/open-finance"
            />
          )}

          <NavRow
            icon={TelegramLogoIcon}
            title={t("rows.telegram.title")}
            subtitle={t("rows.telegram.subtitle")}
            href="/telegram"
          />

          {mounted && googleLink.email && !googleLink.isEmailVerified && (
            <button
              type="button"
              onClick={() => {
                setVerifyDialogOpen(true);
                if (!googleLink.verificationSent) {
                  void googleLink.sendVerificationCode();
                }
              }}
              className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30 active:bg-muted/60"
            >
              <RowIcon icon={EnvelopeSimpleIcon} />
              <RowContent
                title={t("rows.verifyEmail.title")}
                subtitle={
                  googleLink.verificationSent
                    ? t("rows.verifyEmail.subtitleSent")
                    : t("rows.verifyEmail.subtitlePending")
                }
              />
              <span className="shrink-0 text-xs font-medium text-warning">
                {googleLink.verificationSent
                  ? t("rows.verifyEmail.sentBadge")
                  : t("rows.verifyEmail.action")}
              </span>
            </button>
          )}

          <button
            type="button"
            disabled={
              googleLink.isLoading ||
              googleLink.isLinking ||
              googleLink.isLinked ||
              !googleLink.isEmailVerified
            }
            onClick={() => {
              void googleLink.linkGoogle("/more");
            }}
            className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/30 active:bg-muted/60 disabled:pointer-events-none disabled:opacity-80"
          >
            <RowIcon icon={GoogleLogoIcon} />
            <RowContent
              title={t("rows.google.title")}
              subtitle={
                googleLink.isLinked
                  ? t("rows.google.subtitleLinked")
                  : !googleLink.isEmailVerified
                    ? t("rows.google.subtitleVerifyFirst")
                    : t("rows.google.subtitleUnlinked")
              }
            />
            {googleLink.isLinked ? (
              <span className="shrink-0 rounded-full bg-positive/10 px-2.5 py-0.5 text-xs font-medium text-positive">
                {t("rows.google.linkedBadge")}
              </span>
            ) : (
              <span className="shrink-0 text-xs font-medium text-primary">
                {t("rows.google.linkAction")}
              </span>
            )}
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild disabled={!mounted}>
              <button
                type="button"
                className="flex min-h-16 w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-muted/30 active:bg-muted/60"
              >
                <RowIcon icon={activeTheme === "dark" ? MoonIcon : SunIcon} />
                <RowContent title={t("rows.theme.title")} />
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="whitespace-nowrap text-[13px] text-muted-foreground">
                    {tCommon(`theme.${activeTheme}`)}
                  </span>
                  <CaretRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup value={activeTheme} onValueChange={setTheme}>
                {themeValues.map((value) => (
                  <DropdownMenuRadioItem key={value} value={value}>
                    {tCommon(`theme.${value}`)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex min-h-16 w-full items-center gap-3.5 px-4 py-3.5 text-left transition-colors hover:bg-muted/30 active:bg-muted/60"
              >
                <RowIcon icon={GlobeIcon} />
                <RowContent title={t("rows.language.title")} />
                <span className="flex shrink-0 items-center gap-1.5">
                  <span className="whitespace-nowrap text-[13px] text-muted-foreground">
                    {tCommon(`language.${locale}`)}
                  </span>
                  <CaretRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
                </span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuRadioGroup
                value={locale}
                onValueChange={(nextLocale) => router.replace(pathname, { locale: nextLocale })}
              >
                {routing.locales.map((nextLocale) => (
                  <DropdownMenuRadioItem key={nextLocale} value={nextLocale}>
                    {tCommon(`language.${nextLocale}`)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-16 w-full items-center gap-3.5 px-4 py-3.5 text-negative transition-colors hover:bg-negative/5 active:bg-negative/10"
          >
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-negative/10 text-negative"
            >
              <SignOutIcon className="size-5" />
            </span>
            <span className="flex-1 text-left text-[15px] font-medium">
              {t("rows.signOut.title")}
            </span>
          </button>
        </Card>
      </div>

      {mounted && googleLink.email && (
        <VerifyEmailDialog
          open={verifyDialogOpen}
          onOpenChange={setVerifyDialogOpen}
          email={googleLink.email}
          isSending={googleLink.isSendingVerification}
          isVerifying={googleLink.isVerifyingEmail}
          onResend={googleLink.sendVerificationCode}
          onVerify={googleLink.verifyEmailCode}
        />
      )}
    </div>
  );
}
