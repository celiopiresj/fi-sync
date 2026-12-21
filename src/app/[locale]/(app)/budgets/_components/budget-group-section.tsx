"use client";

import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { sumAmounts } from "../_lib/budget-calculations";
import { BudgetItemRow } from "./budget-item-row";
import { Card } from "@/components/ui/card";
import { BudgetItemCard } from "./budget-item-card";
import type { BudgetItemWithSpending } from "../_types/types";

type BudgetGroupSectionProps = {
  name: string;
  items: BudgetItemWithSpending[];
  viewMode: "cards" | "list";
  onEditItem: () => void;
};

export function BudgetGroupSection({
  name,
  items,
  viewMode,
  onEditItem,
}: BudgetGroupSectionProps) {
  const t = useTranslations("scrn-budgets");
  const format = useFormatter();

  const totalSpent = sumAmounts(items.map((item) => item.spent));
  const totalLimit = sumAmounts(items.map((item) => item.limit));
  const isGroupOverBudget = totalSpent > totalLimit;

  const spentFormatted = format.number(totalSpent, {
    style: "currency",
    currency: "BRL",
  });
  const limitFormatted = format.number(totalLimit, {
    style: "currency",
    currency: "BRL",
  });

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 border-b border-border pb-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div className="flex min-w-0 items-center justify-between gap-2 sm:justify-start">
          <div className="flex min-w-0 items-center gap-2">
            <span
              aria-hidden="true"
              className={cn(
                "size-2.5 shrink-0 rounded-full",
                isGroupOverBudget ? "bg-negative" : "bg-positive",
              )}
            />
            <h3 className="min-w-0 break-words text-xs font-extrabold tracking-wider text-foreground uppercase">
              {name}
            </h3>
          </div>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
            {t("group.categoryCount", { count: items.length })}
          </span>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 text-xs font-semibold sm:shrink-0 sm:justify-end">
          <span className={cn("whitespace-nowrap tabular-nums", isGroupOverBudget && "text-negative")}>
            {t("group.spentLabel", { value: spentFormatted })}
          </span>
          <span className="whitespace-nowrap font-normal tabular-nums text-muted-foreground">
            {t("group.limitLabel", { value: limitFormatted })}
          </span>
        </div>
      </div>

      {viewMode === "list" ? (
        <Card className="gap-0 divide-y divide-border/70 px-4 py-0">
          {items.map((item) => (
            <BudgetItemRow key={item.id} item={item} />
          ))}
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => (
            <BudgetItemCard key={item.id} item={item} onEdit={onEditItem} />
          ))}
        </div>
      )}
    </div>
  );
}
