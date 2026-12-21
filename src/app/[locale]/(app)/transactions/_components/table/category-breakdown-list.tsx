"use client";

import { Skeleton } from "@/components/ui/skeleton";
import { useFormatter, useTranslations } from "next-intl";
import { useMemo } from "react";
import { useCategoryBreakdown } from "../../_hooks/use-category-breakdown";
import type { TransactionFilters } from "../../actions";

type CategoryBreakdownListProps = {
  // The screen's full current filters (same object passed to
  // listTransactions) — see useCategoryBreakdown/getCategoryExpenseBreakdown
  // for which fields actually apply.
  filters: TransactionFilters;
  onSelectCategory: (categoryId: string) => void;
};

const TOP_CATEGORY_COUNT = 4;
const OTHER_ID = "__other__";

export function CategoryBreakdownList({
  filters,
  onSelectCategory,
}: CategoryBreakdownListProps) {
  const t = useTranslations("scrn-transactions");
  const format = useFormatter();
  const { data } = useCategoryBreakdown(filters);

  // Top 4 + an "Outras" row absorbing the rest — a display-only grouping
  // over the already-small, already-aggregated server result, not a
  // second aggregation pass.
  const rows = useMemo(() => {
    if (!data || data.items.length === 0) return [];
    const top = data.items.slice(0, TOP_CATEGORY_COUNT);
    const rest = data.items.slice(TOP_CATEGORY_COUNT);
    const otherTotal = rest.reduce((sum, item) => sum + item.total, 0);
    return otherTotal > 0
      ? [
          ...top,
          {
            id: OTHER_ID,
            name: t("chart.byCategory.other"),
            total: otherTotal,
          },
        ]
      : top;
  }, [data, t]);

  if (!data) {
    return (
      <div className="flex flex-col gap-2.5">
        <Skeleton className="h-5 w-full rounded" />
        <Skeleton className="h-5 w-full rounded" />
        <Skeleton className="h-5 w-4/5 rounded" />
      </div>
    );
  }

  if (data.items.length === 0) {
    return (
      <p className="text-xs text-muted-foreground">
        {t("chart.byCategory.empty")}
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((item) => {
        // "Outras" folds several categories together, so clicking it
        // can't apply a single category filter the way every other row
        // can.
        const isOther = item.id === OTHER_ID;
        const share =
          data.totalExpenses > 0 ? (item.total / data.totalExpenses) * 100 : 0;

        return (
          <button
            key={item.id}
            type="button"
            disabled={isOther}
            onClick={() => onSelectCategory(item.id)}
            className="flex min-h-11 flex-col justify-center gap-1 text-left disabled:cursor-default sm:min-h-0">
            <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
              <span className="min-w-0 break-words text-xs">{item.name}</span>
              <span className="shrink-0 whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                {format.number(item.total, {
                  style: "currency",
                  currency: "BRL",
                })}
              </span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-negative"
                style={{ width: `${share}%` }}
              />
            </div>
          </button>
        );
      })}
    </div>
  );
}
