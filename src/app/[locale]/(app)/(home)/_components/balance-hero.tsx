"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { KpiPill } from "@/components/screen/kpi-card";
import { cn } from "@/lib/utils";
import { useHomeMoney } from "../_hooks/use-home-money";
import { availableAfterInvoices } from "../_lib/overview-money";
import type { HomeOverview } from "../_types/types";

type BalanceHeroProps = {
  overview: HomeOverview;
  visible: boolean;
  compact?: boolean;
};

export function BalanceHero({ overview, visible, compact = false }: BalanceHeroProps) {
  const t = useTranslations("scrn-home");
  const money = useHomeMoney(visible);
  const net = overview.netChangeThisMonth;
  const available = availableAfterInvoices(overview.totalBalance, overview.invoicesDue);

  return (
    <Card className="justify-between">
      <CardContent className="flex flex-col gap-1.5">
        <div
          className={cn(
            "flex gap-1.5",
            compact ? "flex-col items-start" : "flex-wrap items-center justify-between",
          )}
        >
          <span className="text-[11px] font-semibold tracking-wider uppercase text-muted-foreground">
            {t("kpis.totalBalance")}
          </span>
          {!compact && (
            <KpiPill tone={net >= 0 ? "positive" : "negative"}>
              {t("kpis.totalBalanceSubtitle", { value: money(net, { signed: true }) })}
            </KpiPill>
          )}
        </div>
        <span
          className={cn(
            "font-heading font-bold tracking-tight whitespace-nowrap text-foreground tabular-nums",
            compact ? "text-3xl" : "text-4xl",
          )}
        >
          {money(overview.totalBalance)}
        </span>
        {compact && (
          <KpiPill tone={net >= 0 ? "positive" : "negative"}>
            {t("kpis.totalBalanceSubtitle", { value: money(net, { signed: true }) })}
          </KpiPill>
        )}
        <span className="text-xs text-muted-foreground">
          {t("kpis.totalBalanceAccounts", { count: overview.accountsCount })}
        </span>
      </CardContent>

      <CardContent className="grid grid-cols-2 gap-3 border-t border-border/60 pt-4">
        <Link
          href="/invoices"
          className="-m-1.5 flex min-w-0 flex-col gap-0.5 rounded-xl p-1.5 transition-colors hover:bg-muted/50"
        >
          <span className="break-words text-xs font-medium text-muted-foreground">
            {t("kpis.invoicesDue")}
          </span>
          <span
            className={cn(
              "font-heading text-sm font-semibold whitespace-nowrap tabular-nums sm:text-base",
              overview.invoicesDue > 0 ? "text-warning" : "text-foreground",
            )}
          >
            {money(overview.invoicesDue)}
          </span>
          <span className="break-words text-xs text-muted-foreground">
            {t("kpis.invoicesDueCount", { count: overview.attention.closedInvoicesCount })}
          </span>
        </Link>
        <div className="flex min-w-0 flex-col gap-0.5 border-l border-border/60 pl-3">
          <span className="break-words text-xs font-medium text-muted-foreground">
            {t("kpis.availableAfterInvoices")}
          </span>
          <span
            className={cn(
              "font-heading text-sm font-semibold whitespace-nowrap tabular-nums sm:text-base",
              available < 0 ? "text-negative" : "text-foreground",
            )}
          >
            {money(available)}
          </span>
          <span className="break-words text-xs text-muted-foreground">
            {t("kpis.availableAfterInvoicesHint")}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
