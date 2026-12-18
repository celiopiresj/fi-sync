"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";

type ListLoadingProps = {
  rows?: number;
};

// What a list shows while the query for the current filters has no data
// yet — in place of its empty state. Never fall back to data fetched for
// other filters (e.g. the server-seeded defaults): with a person filter on,
// that showed another month's/tab's rows rescoped to R$ 0,00.
export function ListLoading({ rows = 5 }: ListLoadingProps) {
  const tCommon = useTranslations("common");
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-3 py-4">
      <span className="sr-only">{tCommon("status.loading")}</span>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="flex items-center gap-3 px-2">
          <Skeleton className="size-9 shrink-0 rounded-xl" />
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  );
}
