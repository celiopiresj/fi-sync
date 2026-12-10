"use client";

import { useFormatter, useTranslations } from "next-intl";
import { WarningIcon } from "@phosphor-icons/react";
import { AmountInput } from "@/components/form/amount-field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { DATE_ONLY_FORMAT_OPTIONS } from "@/lib/date";
import { formatPersonName } from "@/lib/format-person-name";
import {
  installmentAmountModeValues,
  transactionTypeValues,
  type CreditBatchRowFormValues,
} from "../../_schema/schema";
import { useCreditRowInstallments } from "../../_hooks/use-credit-row-installments";
import { resolveAmount } from "../../_lib/batch-amounts";
import {
  activeCardsFor,
  filterCategoriesForRowType,
  installmentCountOf,
  resolveCreditCardId,
} from "../../_lib/credit-batch-rows";
import type {
  AccountOption,
  CategoryOption,
  PersonOption,
} from "../../_types/types";
import { INSTALLMENT_OPTIONS } from "../../_constants/constants";
import { BatchSplitsFields } from "./batch-splits-fields";
import { ChipSelect } from "./chip-select";
import { CreatePersonInline } from "./create-person-inline";

type CreditBatchRowFieldsProps = {
  value: CreditBatchRowFormValues;
  onChange: (patch: Partial<CreditBatchRowFormValues>) => void;
  // Card account and date come from the mobile screen's "applies to
  // every row" header, not from the row itself.
  account: AccountOption | undefined;
  date: string;
  categories: CategoryOption[];
  people: PersonOption[];
};

// Editor for ONE row of the mobile credit-card batch: the credit
// counterpart of BatchRowFields. The past-due installments choice that
// the desktop table asks in a dialog is inline here, since a row is
// edited in place rather than committed through an "Adicionar" button.
// Callers mount it with a `key` per row (BatchSplitsFields derives its
// toggle from the row it is first handed).
export function CreditBatchRowFields({
  value,
  onChange,
  account,
  date,
  categories,
  people,
}: CreditBatchRowFieldsProps) {
  const t = useTranslations("scrn-transactions");
  const format = useFormatter();

  const activeCards = activeCardsFor(account, value.cardId);
  const filteredCategories = filterCategoriesForRowType(categories, value.type);
  const installmentCount = installmentCountOf(value);
  const resolvedAmount = resolveAmount(value.amount);
  const {
    invoicePreview,
    currentInstallmentNumber,
    firstNewInstallmentCycle,
    upcomingInstallmentsCount,
    firstInstallmentPastDue,
  } = useCreditRowInstallments(account?.id ?? "", date, installmentCount);

  return (
    <div className="flex flex-col gap-3">
      <ToggleGroup
        type="single"
        variant="tabs"
        value={value.type}
        onValueChange={(next) => {
          if (next) onChange({ type: next as CreditBatchRowFormValues["type"] });
        }}
        className="w-full"
      >
        {transactionTypeValues.map((type) => (
          <ToggleGroupItem key={type} value={type} className="flex-1">
            {t(type === "income" ? "fields.type.creditIncome" : `fields.type.${type}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="flex gap-2">
        <Input
          className="flex-1"
          value={value.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder={t("fields.description.placeholderCredit")}
          aria-label={t("fields.description.label")}
        />
        <AmountInput
          className="w-28"
          value={value.amount}
          onChange={(next) => onChange({ amount: next })}
          placeholder={t("fields.amount.placeholder")}
          aria-label={t("fields.amount.label")}
          allowExpression
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {activeCards.length > 1 && (
          <ChipSelect
            label={t("fields.card.holderLabel")}
            value={resolveCreditCardId(account, value.cardId)}
            onChange={(next) => onChange({ cardId: next })}
            options={activeCards.map((card) => ({
              value: card.id,
              label: card.lastFourDigits
                ? `${card.name} •••• ${card.lastFourDigits}`
                : card.name,
            }))}
            sheetTitle={t("fields.card.holderLabel")}
          />
        )}
        <ChipSelect
          label={t("batch.columns.category")}
          value={value.categoryId}
          onChange={(next) => onChange({ categoryId: next })}
          options={filteredCategories.map((category) => ({
            value: category.id,
            label: category.name,
          }))}
          isInvalid={!value.categoryId}
          sheetTitle={t("batch.columns.category")}
        />
        <ChipSelect
          label={t("batch.columns.installments")}
          value={value.installments}
          onChange={(next) => onChange({ installments: next })}
          options={INSTALLMENT_OPTIONS.map((count) => ({
            value: count,
            label: t("fields.installments.optionLabel", { count: Number(count) }),
          }))}
          sheetTitle={t("batch.columns.installments")}
        />
        {people.length > 1 && (
          <ChipSelect
            label={t("batch.columns.person")}
            value={value.personId}
            onChange={(next) => onChange({ personId: next })}
            options={people.map((person) => ({
              value: person.id,
              label: person.name,
            }))}
            formatDisplay={formatPersonName}
            sheetTitle={t("batch.columns.person")}
            footer={
              <div className="border-t border-border p-1.5 pt-2">
                <CreatePersonInline
                  label={t("splits.newPerson")}
                  triggerClassName="px-1.5"
                  onCreated={(person) => onChange({ personId: person.id })}
                />
              </div>
            }
          />
        )}
      </div>

      {installmentCount > 1 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">
            {t("fields.installmentAmountMode.label")}
          </span>
          <ToggleGroup
            type="single"
            variant="tabs"
            value={value.installmentAmountMode}
            onValueChange={(next) => {
              if (next) {
                onChange({
                  installmentAmountMode:
                    next as CreditBatchRowFormValues["installmentAmountMode"],
                });
              }
            }}
            className="w-full"
          >
            {installmentAmountModeValues.map((mode) => (
              <ToggleGroupItem key={mode} value={mode} className="flex-1 text-xs">
                {t(`fields.installmentAmountMode.${mode}`)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
          {value.installmentAmountMode === "perInstallment" &&
            resolvedAmount !== null && (
              <p className="text-[11px] text-muted-foreground">
                {t("fields.installmentAmountMode.totalPreview", {
                  value: format.number(resolvedAmount * installmentCount, {
                    style: "currency",
                    currency: "BRL",
                  }),
                })}
              </p>
            )}
        </div>
      )}

      <BatchSplitsFields value={value} onChange={onChange} people={people} />

      {invoicePreview && (
        <p className="text-[11px] text-muted-foreground">
          {t("fields.invoicePreview.label", {
            closingDate: format.dateTime(
              new Date(invoicePreview.closingDate),
              DATE_ONLY_FORMAT_OPTIONS,
            ),
            dueDate: format.dateTime(
              new Date(invoicePreview.dueDate),
              DATE_ONLY_FORMAT_OPTIONS,
            ),
          })}
          {currentInstallmentNumber && (
            <>
              {" "}
              {t("fields.invoicePreview.currentInstallment", {
                number: currentInstallmentNumber,
                total: installmentCount,
              })}
            </>
          )}
        </p>
      )}

      {firstInstallmentPastDue && firstNewInstallmentCycle && (
        <div className="flex flex-col gap-2 rounded-xl bg-warning/10 p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-warning">
            <WarningIcon className="size-4 shrink-0" aria-hidden="true" />
            {t("batch.mobile.pastInstallmentsTitle")}
          </p>
          <p className="text-xs text-foreground">
            {t("dialog.pastInstallments.description", {
              dueDate: format.dateTime(
                new Date(firstNewInstallmentCycle.dueDate),
                DATE_ONLY_FORMAT_OPTIONS,
              ),
              total: installmentCount,
              upcoming: upcomingInstallmentsCount,
            })}
          </p>
          <ToggleGroup
            type="single"
            variant="tabs"
            value={value.skipPastInstallments ? "upcoming" : "all"}
            onValueChange={(next) => {
              if (next) onChange({ skipPastInstallments: next === "upcoming" });
            }}
            className="w-full"
          >
            <ToggleGroupItem value="all" className="flex-1 text-xs">
              {t("dialog.pastInstallments.addAll")}
            </ToggleGroupItem>
            <ToggleGroupItem value="upcoming" className="flex-1 text-xs">
              {t("dialog.pastInstallments.addUpcoming")}
            </ToggleGroupItem>
          </ToggleGroup>
        </div>
      )}
    </div>
  );
}
