"use client";

import { createElement, useMemo, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import {
  CaretLeftIcon,
  CheckIcon,
  CreditCardIcon,
  PlusIcon,
  SpinnerIcon,
  TrashIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { DrawerTitle } from "@/components/ui/drawer";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
} from "@/components/ui/empty";
import { FormError } from "@/components/form/form-error";
import { cn } from "@/lib/utils";
import { todayCalendarDate } from "@/lib/date";
import { resolveCategoryIcon } from "@/lib/category-icons";
import type { CreditBatchRowFormValues } from "../../_schema/schema";
import { filterCreditBatchAccounts } from "../../_lib/batch-accounts";
import { hasSplitWithoutPerson } from "../../_lib/batch-amounts";
import {
  applyCreditRowPatch,
  hasCreditSplitsMismatch,
  installmentCountOf,
  makeEmptyCreditBatchRow,
  missingCreditRowFieldKey,
  normalizeCreditRowAmount,
  resolveCreditCardId,
  signedCreditRowTotal,
} from "../../_lib/credit-batch-rows";
import type {
  AccountOption,
  CategoryOption,
  PersonOption,
} from "../../_types/types";
import { ChipSelect, DateChipSelect } from "./chip-select";
import { CreditBatchRowFields } from "./credit-batch-row-fields";

type CreditBatchTransactionMobileProps = {
  accounts: AccountOption[];
  categories: CategoryOption[];
  people: PersonOption[];
  defaultPersonId: string | null;
  defaultAccountId: string | null;
  onSubmit: (
    rows: CreditBatchRowFormValues[],
  ) => Promise<{ error: string | null; rowIndex: number | null }>;
  onSuccess: (count: number) => void;
  onBack: () => void;
};

// The FAB's full-screen credit-card batch: the credit counterpart of
// BatchTransactionMobile, with the same interaction (card + date hoisted
// into one "applies to every row" header, rows edited in place) and the
// same Server Action as the desktop CreditBatchTransactionTable
// (createCreditTransactionsBatch). Row rules live in
// _lib/credit-batch-rows.ts, shared with that table.
export function CreditBatchTransactionMobile({
  accounts,
  categories,
  people,
  defaultPersonId,
  defaultAccountId,
  onSubmit,
  onSuccess,
  onBack,
}: CreditBatchTransactionMobileProps) {
  const t = useTranslations("scrn-transactions");
  const format = useFormatter();

  const creditAccounts = useMemo(
    () => filterCreditBatchAccounts(accounts),
    [accounts],
  );

  const [accountId, setAccountId] = useState(
    () =>
      creditAccounts.find((account) => account.id === defaultAccountId)?.id ??
      creditAccounts[0]?.id ??
      "",
  );
  const [date, setDate] = useState(() => todayCalendarDate());
  const account = creditAccounts.find((a) => a.id === accountId);

  const [rows, setRows] = useState<CreditBatchRowFormValues[]>([]);
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [errorRowIndex, setErrorRowIndex] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Rows as they will be posted: the header's card account and date are
  // stamped on, and the physical card falls back to the titular's when
  // the row has none for this account. One source of truth, so changing
  // the header card never leaves a row pointing at another account.
  const effectiveRows = rows.map((row) => ({
    ...row,
    accountId,
    date,
    cardId: resolveCreditCardId(account, row.cardId),
  }));

  function patchRow(index: number, patch: Partial<CreditBatchRowFormValues>) {
    setRows((current) =>
      current.map((row, i) =>
        i === index ? applyCreditRowPatch(row, patch, categories) : row,
      ),
    );
  }

  function handleAddRow() {
    setRows((current) => [
      ...current,
      makeEmptyCreditBatchRow(defaultPersonId, accountId),
    ]);
    setExpandedIndex(rows.length);
  }

  function handleDeleteRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
    setExpandedIndex((current) => {
      if (current === null || current === index) return null;
      return current > index ? current - 1 : current;
    });
  }

  const readyFlags = effectiveRows.map(
    (row) => missingCreditRowFieldKey(row) === null &&
      !hasCreditSplitsMismatch(row) &&
      !hasSplitWithoutPerson(row.splits),
  );
  const readyCount = readyFlags.filter(Boolean).length;
  const canSubmit =
    rows.length > 0 && readyCount === rows.length && Boolean(accountId) && Boolean(date);
  const total = effectiveRows.reduce(
    (sum, row, index) =>
      readyFlags[index] ? sum + (signedCreditRowTotal(row) ?? 0) : sum,
    0,
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setServerError(null);
    setErrorRowIndex(null);
    setIsSubmitting(true);
    try {
      const result = await onSubmit(effectiveRows.map(normalizeCreditRowAmount));
      if (result.error) {
        setServerError(result.error);
        setErrorRowIndex(result.rowIndex);
        if (result.rowIndex !== null) setExpandedIndex(result.rowIndex);
      } else {
        onSuccess(rows.length);
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-2 px-4 py-3">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("batch.mobile.back")}
          onClick={onBack}
        >
          <CaretLeftIcon />
        </Button>
        <div className="flex min-w-0 flex-col">
          <DrawerTitle>{t("batch.mobile.creditTitle")}</DrawerTitle>
          <span className="text-xs text-muted-foreground">
            {t("batch.mobile.subtitle", { count: rows.length })}
          </span>
        </div>
      </header>

      {creditAccounts.length === 0 ? (
        <Empty className="flex-1">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CreditCardIcon />
            </EmptyMedia>
            <EmptyDescription>{t("batch.mobile.noCards")}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <div className="flex shrink-0 flex-col gap-2 border-y border-border bg-muted/30 px-4 py-3">
            <span className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {t("batch.mobile.appliesToAll")}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <ChipSelect
                label={t("fields.card.label")}
                value={accountId}
                onChange={setAccountId}
                options={creditAccounts.map((a) => ({ value: a.id, label: a.name }))}
                isInvalid={!accountId}
                sheetTitle={t("fields.card.label")}
              />
              <DateChipSelect
                label={t("batch.columns.date")}
                value={date}
                onChange={setDate}
                isInvalid={!date}
                sheetTitle={t("batch.columns.date")}
              />
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4">
            {rows.length === 0 && (
              <p className="py-8 text-center text-xs text-muted-foreground">
                {t("batch.mobile.empty")}
              </p>
            )}

            {effectiveRows.map((row, index) => {
              const isExpanded = expandedIndex === index;
              const signedAmount = signedCreditRowTotal(row);
              const category = categories.find((c) => c.id === row.categoryId);
              const installmentCount = installmentCountOf(row);

              return (
                <div
                  key={index}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border p-3",
                    isExpanded
                      ? "border-primary bg-primary/5"
                      : errorRowIndex === index
                        ? "border-destructive/50 bg-destructive/5"
                        : "border-border",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={cn(
                        "mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md text-[11px] font-semibold tabular-nums",
                        isExpanded
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {index + 1}
                    </span>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedIndex(isExpanded ? null : index)}
                      className="flex min-w-0 flex-1 flex-col text-left"
                    >
                      <span
                        className={cn(
                          "text-sm font-medium break-words",
                          !row.description.trim() && "text-muted-foreground",
                        )}
                      >
                        {row.description.trim() || t("fields.description.label")}
                      </span>
                      {signedAmount !== null && (
                        <span
                          className={cn(
                            "text-sm font-semibold whitespace-nowrap tabular-nums",
                            signedAmount < 0 ? "text-negative" : "text-positive",
                          )}
                        >
                          {format.number(signedAmount, {
                            style: "currency",
                            currency: "BRL",
                          })}
                        </span>
                      )}
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="shrink-0"
                      onClick={() => handleDeleteRow(index)}
                    >
                      <TrashIcon />
                      <span className="sr-only">{t("batch.removeRow")}</span>
                    </Button>
                  </div>

                  {isExpanded ? (
                    <CreditBatchRowFields
                      key={index}
                      value={row}
                      onChange={(patch) => patchRow(index, patch)}
                      account={account}
                      date={date}
                      categories={categories}
                      people={people}
                    />
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5 pl-8.5">
                      {category && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {createElement(resolveCategoryIcon(category.icon), {
                            className: "size-3",
                            "aria-hidden": true,
                          })}
                          {category.name}
                        </span>
                      )}
                      {installmentCount > 1 && (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {t("fields.installments.optionLabel", {
                            count: installmentCount,
                          })}
                        </span>
                      )}
                      {row.splits.length > 1 && (
                        <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                          {t("table.splitPill", { count: row.splits.length })}
                        </span>
                      )}
                      {!readyFlags[index] && (
                        <span className="inline-flex items-center rounded-full bg-warning/10 px-2 py-0.5 text-[11px] text-warning">
                          {t("batch.mobile.rowIncomplete")}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            <button
              type="button"
              onClick={handleAddRow}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-dashed border-border py-3 text-sm font-medium text-primary transition-colors hover:bg-accent/50"
            >
              <PlusIcon className="size-4" aria-hidden="true" />
              {t("batch.mobile.addRow")}
            </button>
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t border-border p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <FormError title={t("toast.error")} description={serverError} />

            <div className="flex flex-col" aria-live="polite">
              <span className="text-xs text-muted-foreground">
                {t("batch.mobile.readyRows", { count: readyCount })}
              </span>
              <span
                className={cn(
                  "text-lg font-semibold tabular-nums",
                  total < 0 ? "text-negative" : "text-positive",
                )}
              >
                {format.number(total, { style: "currency", currency: "BRL" })}
              </span>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit || isSubmitting}
              aria-busy={isSubmitting}
              className="w-full"
            >
              {isSubmitting ? (
                <SpinnerIcon className="size-4 animate-spin" />
              ) : (
                <CheckIcon className="size-4" />
              )}
              {t("batch.mobile.submitCount", { count: rows.length })}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
