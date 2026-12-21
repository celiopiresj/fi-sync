"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CreditCardIcon } from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { resolveTileHeaderClass } from "@/lib/card-color";
import type { WalletOverview } from "../_types/types";

type WalletCardsCarouselProps = {
  overview: WalletOverview;
};

export function WalletCardsCarousel({ overview }: WalletCardsCarouselProps) {
  const t = useTranslations("scrn-wallet");
  const format = useFormatter();

  function money(value: number) {
    return format.number(value, { style: "currency", currency: "BRL" });
  }

  return (
    <div className="flex flex-col gap-2">
      <Link
        href="/cards"
        className="flex min-h-11 items-center justify-between gap-2 px-1"
      >
        <span className="font-heading text-sm font-semibold text-foreground">
          {t("cards.creditCards.title")}
        </span>
        <span className="shrink-0 text-xs font-medium text-primary whitespace-nowrap">
          {t("buttons.viewAll")}
        </span>
      </Link>

      {overview.cardAccounts.length === 0 ? (
        <p className="px-1 text-xs text-muted-foreground">{t("cards.creditCards.empty")}</p>
      ) : (
        <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-1">
          {overview.cardAccounts.map((account) => {
            const lastFourDigits = account.cards[0]?.lastFourDigits;
            const headerClass = resolveTileHeaderClass(account.cards[0]?.colorStyle ?? null);

            return (
              <div
                key={account.id}
                className={cn(
                  "flex w-64 shrink-0 snap-start flex-col gap-3 rounded-2xl p-4",
                  headerClass,
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-col">
                    <span className="break-words text-sm font-semibold">{account.name}</span>
                    {lastFourDigits && (
                      <span className="text-xs opacity-75">•••• {lastFourDigits}</span>
                    )}
                  </div>
                  <CreditCardIcon
                    aria-hidden="true"
                    weight="fill"
                    className="size-5 shrink-0 opacity-90"
                  />
                </div>

                <span className="font-heading text-xl font-bold whitespace-nowrap tabular-nums">
                  {money(account.spent)}
                </span>

                <div className="flex flex-col gap-1.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-background/25">
                    <div
                      className={cn("h-full rounded-full bg-background")}
                      style={{ width: `${Math.min(100, account.usagePercent)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs opacity-90">
                    <span>{t("cards.creditCards.usage", { value: `${account.usagePercent}%` })}</span>
                    {account.dueDay !== null && (
                      <span>{t("cards.creditCards.due", { day: account.dueDay })}</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
