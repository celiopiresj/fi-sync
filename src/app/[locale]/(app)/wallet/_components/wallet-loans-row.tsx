"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CaretRightIcon, HandCoinsIcon } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import type { WalletOverview } from "../_types/types";

type WalletLoansRowProps = {
  overview: WalletOverview;
};

export function WalletLoansRow({ overview }: WalletLoansRowProps) {
  const t = useTranslations("scrn-wallet");
  const format = useFormatter();

  return (
    <Card className="gap-0 py-0">
      <Link
        href="/loans"
        className="flex min-h-16 items-center gap-3 p-4 transition-colors hover:bg-muted/40 active:bg-muted/60"
      >
        <span
          aria-hidden="true"
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
        >
          <HandCoinsIcon className="size-5" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-heading text-sm font-semibold text-foreground">
              {t("cards.loans.title")}
            </span>
            <span className="flex shrink-0 items-center gap-1 font-heading text-sm font-semibold whitespace-nowrap text-positive tabular-nums">
              {format.number(overview.totalReceivable, { style: "currency", currency: "BRL" })}
              <CaretRightIcon aria-hidden="true" className="size-4 text-muted-foreground" />
            </span>
          </div>
          <span className="break-words text-xs text-muted-foreground">
            {t("cards.loans.subtitle", { count: overview.peopleOwingCount })}
          </span>
        </div>
      </Link>
    </Card>
  );
}
