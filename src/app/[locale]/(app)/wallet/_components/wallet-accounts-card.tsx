"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { BankIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Card } from "@/components/ui/card";
import type { WalletOverview } from "../_types/types";

const PREVIEW_COUNT = 4;

type WalletAccountsCardProps = {
  overview: WalletOverview;
};

export function WalletAccountsCard({ overview }: WalletAccountsCardProps) {
  const t = useTranslations("scrn-wallet");
  const format = useFormatter();

  function money(value: number) {
    return format.number(value, { style: "currency", currency: "BRL" });
  }

  return (
    <Card className="gap-0 py-0">
      <Link
        href="/accounts"
        className="flex min-h-12 items-center justify-between gap-2 p-4 transition-colors hover:bg-muted/40 active:bg-muted/60"
      >
        <span className="font-heading text-sm font-semibold text-foreground">
          {t("cards.accounts.title")}
        </span>
        <span className="flex shrink-0 items-center gap-1.5 font-heading text-sm font-semibold whitespace-nowrap tabular-nums">
          {money(overview.totalBalance)}
          <CaretRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </span>
      </Link>

      <div className="flex flex-col divide-y divide-border/60 border-t border-border/60">
        {overview.accounts.slice(0, PREVIEW_COUNT).map((account) => (
          <div key={account.id} className="flex items-center gap-3 px-4 py-3">
            <span
              aria-hidden="true"
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground"
            >
              <BankIcon className="size-4" />
            </span>
            <span className="min-w-0 flex-1 break-words text-sm font-medium text-foreground">
              {account.name}
            </span>
            <span className="shrink-0 font-heading text-sm font-semibold whitespace-nowrap tabular-nums">
              {money(account.balance)}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
