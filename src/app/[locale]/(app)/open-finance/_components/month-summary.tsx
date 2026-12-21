"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { MonthSummaryProps } from "../_types/types";

// A three-cell strip inside the import panel (not a row of separate stat
// cards): it summarizes the month tab right above it.
export function MonthSummary({ summary }: MonthSummaryProps) {
  const t = useTranslations("scrn-open-finance");
  const formatter = useFormatter();
  return (
    <dl className="grid grid-cols-1 divide-y divide-border border-b bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0">
      <div className="flex min-w-0 items-baseline justify-between gap-3 px-4 py-3.5 sm:flex-col sm:items-start sm:gap-1 sm:px-5 sm:py-4">
        <dt className="break-words text-xs text-muted-foreground">{t("cards.summary.income")}</dt>
        <dd className="text-base font-semibold whitespace-nowrap text-positive tabular-nums sm:text-lg">
          {formatter.number(Number(summary.income), { style: "currency", currency: "BRL" })}
        </dd>
      </div>
      <div className="flex min-w-0 items-baseline justify-between gap-3 px-4 py-3.5 sm:flex-col sm:items-start sm:gap-1 sm:px-5 sm:py-4">
        <dt className="break-words text-xs text-muted-foreground">{t("cards.summary.expense")}</dt>
        <dd className="text-base font-semibold whitespace-nowrap text-negative tabular-nums sm:text-lg">
          {formatter.number(Number(summary.expense), { style: "currency", currency: "BRL" })}
        </dd>
      </div>
      <div className="flex min-w-0 items-baseline justify-between gap-3 px-4 py-3.5 sm:flex-col sm:items-start sm:gap-1 sm:px-5 sm:py-4">
        <dt className="break-words text-xs text-muted-foreground">{t("cards.summary.count")}</dt>
        <dd className="text-base font-semibold whitespace-nowrap tabular-nums sm:text-lg">
          {formatter.number(summary.count)}
        </dd>
      </div>
    </dl>
  );
}
