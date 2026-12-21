"use client";

import { createElement } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { resolveCategoryIcon } from "@/lib/category-icons";
import { BudgetProgressBar } from "./budget-progress-bar";
import type { BudgetItemWithSpending } from "../_types/types";

type BudgetItemRowProps = {
  item: BudgetItemWithSpending;
};

export function BudgetItemRow({ item }: BudgetItemRowProps) {
  const t = useTranslations("scrn-budgets");
  const format = useFormatter();

  const spentFormatted = format.number(item.spent, {
    style: "currency",
    currency: "BRL",
  });
  const limitFormatted = format.number(item.limit, {
    style: "currency",
    currency: "BRL",
  });

  const isOverBudget = item.percentage > 100;
  const colorClass = item.category.colorStyle || "bg-muted text-muted-foreground";

  return (
    <div className="flex flex-col gap-1.5 py-2">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <div className="flex min-w-0 items-center gap-2.5">
          <div
            className={cn(
              "flex size-7 shrink-0 items-center justify-center rounded-lg",
              colorClass,
            )}
          >
            {createElement(resolveCategoryIcon(item.category.icon), {
              className: "size-3.5",
              "aria-hidden": true,
            })}
          </div>
          <span className="break-words text-sm font-medium">
            {item.category.name}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="text-sm whitespace-nowrap tabular-nums text-muted-foreground">
            {t("item.spent", {
              spent: spentFormatted,
              limit: limitFormatted,
            })}
          </span>
          <span
            className={`text-xs whitespace-nowrap tabular-nums font-medium ${
              isOverBudget ? "text-negative" : "text-muted-foreground"
            }`}
          >
            {isOverBudget
              ? t("item.overBudget")
              : t("item.percentage", {
                  percentage: Math.round(item.percentage).toString(),
                })}
          </span>
        </div>
      </div>
      <BudgetProgressBar
        percentage={item.percentage}
        limit={limitFormatted}
      />
    </div>
  );
}
