"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CaretRightIcon, PiggyBankIcon } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { WalletOverview } from "../_types/types";

type WalletInvestmentsRowProps = {
  overview: WalletOverview;
};

export function WalletInvestmentsRow({ overview }: WalletInvestmentsRowProps) {
  const t = useTranslations("scrn-wallet");
  const format = useFormatter();
  const isPositive = overview.investmentMovementThisMonth >= 0;

  return (
    <Card className="gap-0 py-0">
      <Link
        href="/investments"
        className="flex min-h-16 items-center gap-3 p-4 transition-colors hover:bg-muted/40 active:bg-muted/60"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-positive/10 text-positive"
        >
          <PiggyBankIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-heading text-sm font-semibold text-foreground">
              {t("cards.investments.title")}
            </span>
            <span className="flex shrink-0 items-center gap-1 font-heading text-sm font-semibold whitespace-nowrap text-foreground tabular-nums">
              {format.number(overview.totalInvested, { style: "currency", currency: "BRL" })}
              <CaretRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            </span>
          </div>
          <span
            className={cn(
              "break-words text-xs",
              isPositive ? "text-positive" : "text-negative",
            )}
          >
            {t(
              isPositive ? "cards.investments.subtitlePositive" : "cards.investments.subtitleNegative",
              {
                value: format.number(Math.abs(overview.investmentMovementThisMonth), {
                  style: "currency",
                  currency: "BRL",
                }),
              },
            )}
          </span>
        </div>
      </Link>
    </Card>
  );
}
