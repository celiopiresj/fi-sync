"use client";

import { useTranslations } from "next-intl";
import { CheckIcon, MagnifyingGlassIcon, CaretLeftIcon, CaretRightIcon, ArrowsClockwiseIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SearchInput } from "@/components/screen/search-input";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { usePreviewReview } from "../_hooks/use-preview-review";
import { PREVIEW_DIRECTIONS } from "../_constants/constants";
import { MonthTabs } from "./month-tabs";
import { MonthSummary } from "./month-summary";
import { PreviewRows } from "./preview-rows";
import { SelectionBar } from "./selection-bar";
import { ExistingDialog } from "./existing-dialog";
import { ReviewSheet } from "./review-sheet";
import type { TransactionTableProps } from "../_types/types";

export function TransactionTable({ source, header, accounts, categories, people, defaultPersonId }: TransactionTableProps) {
  const t = useTranslations("scrn-open-finance");
  const common = useTranslations("common");
  const preview = usePreviewReview(source);
  const { query, filteredRows } = preview;
  const filtered = Boolean(preview.search) || preview.direction !== "all";

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Card className="gap-0 py-0">
        {header}
        <MonthTabs months={preview.months} value={preview.month} onChange={preview.changeMonth} />
        {query.data?.data && <MonthSummary summary={preview.summary} />}
        <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5 sm:px-5">
          <ToggleGroup type="single" variant="tabs" size="sm" value={preview.direction} onValueChange={preview.changeDirection} aria-label={t("filters.label")} className="w-full sm:w-auto">
            {PREVIEW_DIRECTIONS.map((direction) => <ToggleGroupItem key={direction} value={direction} className="h-11 grow sm:h-8 sm:grow-0">{t(`filters.${direction}`)}</ToggleGroupItem>)}
          </ToggleGroup>
          <SearchInput value={preview.search} onChange={preview.changeSearch} placeholder={t("filters.search")} clearLabel={t("filters.clear")} className="w-full sm:min-w-52 sm:flex-1" />
          <Button type="button" variant="outline" size="sm" className="h-11 w-full sm:h-9 sm:w-auto" disabled={query.isFetching} onClick={() => void query.refetch()}><ArrowsClockwiseIcon aria-hidden="true" />{t("buttons.refresh")}</Button>
        </div>

        {query.isPending && <p role="status" className="px-4 pb-5 text-sm text-muted-foreground sm:px-5">{common("status.loading")}</p>}
        {(query.isError || query.data?.error) && <p role="alert" className="px-4 pb-5 text-sm text-negative sm:px-5">{query.data?.error ?? t("errors.provider.description")}</p>}
        {query.data?.data && filteredRows.length === 0 && <Empty className="px-4 py-12 sm:px-5">
          <EmptyHeader>
            <EmptyMedia variant="icon">{filtered ? <MagnifyingGlassIcon aria-hidden="true" /> : <CheckIcon aria-hidden="true" />}</EmptyMedia>
            <EmptyTitle>{filtered ? t("filters.empty") : t("table.empty.title")}</EmptyTitle>
            {!filtered && <EmptyDescription>{t("table.empty.description")}</EmptyDescription>}
          </EmptyHeader>
        </Empty>}
        {filteredRows.length > 0 && <PreviewRows preview={preview} />}

        {(preview.hasPrevious || preview.hasNext) && <div className="flex flex-wrap items-center justify-end gap-3 border-t px-4 py-3.5 sm:px-5">
          <span className="text-xs text-muted-foreground">{t("pagination.page", { page: preview.page })}</span>
          <Button type="button" variant="outline" size="icon-sm" className="size-11 sm:size-8" aria-label={t("buttons.previous")} disabled={query.isFetching || !preview.hasPrevious} onClick={preview.previousPage}><CaretLeftIcon aria-hidden="true" /></Button>
          <Button type="button" variant="outline" size="icon-sm" className="size-11 sm:size-8" aria-label={t("buttons.next")} disabled={query.isFetching || !preview.hasNext} onClick={preview.nextPage}><CaretRightIcon aria-hidden="true" /></Button>
        </div>}
      </Card>

      <SelectionBar preview={preview} />
      <ExistingDialog preview={preview} />

      <ReviewSheet source={source} row={preview.row} remaining={preview.remaining} accounts={accounts} categories={categories} people={people} defaultPersonId={defaultPersonId} onClose={preview.close} onProcessed={preview.processed} />
    </div>
  );
}
