"use client";

import { useTranslations } from "next-intl";
import { AmountInput } from "@/components/form/amount-field";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { formatPersonName } from "@/lib/format-person-name";
import {
  paymentMethodFormValues,
  transactionTypeValues,
  type BatchRowFormValues,
} from "../../_schema/schema";
import type {
  AccountOption,
  CategoryOption,
  PersonOption,
} from "../../_types/types";
import { ChipSelect, DateChipSelect } from "./chip-select";
import { BatchSplitsFields } from "./batch-splits-fields";
import { CreatePersonInline } from "./create-person-inline";

type BatchRowFieldsProps = {
  value: BatchRowFormValues;
  onChange: (patch: Partial<BatchRowFormValues>) => void;
  // Already narrowed to the accounts a debit batch may target — the
  // caller owns that filter (see BatchTransactionTable's own comment on
  // why cards and investment accounts are excluded).
  accounts: AccountOption[];
  categories: CategoryOption[];
  people: PersonOption[];
  // The mobile screen hoists account and date into a single "applies to
  // every row" header, so it hides both chips here rather than repeating
  // them inside each row.
  showAccountChip?: boolean;
  showDateChip?: boolean;
};

// Everything involved in editing ONE batch row: the type toggle,
// description/amount, the chip row, and the "divide with other people"
// card along with its split arithmetic. Extracted from
// BatchTransactionTable so the mobile batch screen edits a row through
// exactly the same fields and the same math instead of a third
// hand-written copy of it.
//
// Callers mount this with a `key` tied to the row being edited: the
// split effects below are written against a single row's lifetime, and
// remounting per row is what re-arms `isFirstTotalRender` naturally
// (the table used to have to reset that ref by hand on every edit).
export function BatchRowFields({
  value,
  onChange,
  accounts,
  categories,
  people,
  showAccountChip = true,
  showDateChip = true,
}: BatchRowFieldsProps) {
  const t = useTranslations("scrn-transactions");

  // Only categories matching the row's own type — same rule the
  // single-transaction forms' pickers follow.
  const categoryType = value.type === "income" ? "INCOME" : "EXPENSE";
  const filteredCategories = categories.filter(
    (category) => category.type === categoryType || category.type === "LOAN",
  );

  function patch(next: Partial<BatchRowFormValues>) {
    // The category picker is scoped to the row's own type — switching
    // type drops a categoryId that no longer matches, same "dependent
    // field reset" the credit batch table does for cardId.
    if (next.type !== undefined && next.type !== value.type) {
      const nextCategoryType = next.type === "income" ? "INCOME" : "EXPENSE";
      const category = categories.find((c) => c.id === value.categoryId);
      if (category && category.type !== nextCategoryType && category.type !== "LOAN") {
        onChange({ ...next, categoryId: "" });
        return;
      }
    }
    onChange(next);
  }

  return (
    <>
      <ToggleGroup
        type="single"
        variant="tabs"
        value={value.type}
        onValueChange={(next) => {
          if (next) patch({ type: next as BatchRowFormValues["type"] });
        }}
        className="w-full">
        {transactionTypeValues.map((type) => (
          <ToggleGroupItem key={type} value={type} className="flex-1">
            {t(`fields.type.${type}`)}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="flex gap-2">
        <Input
          className="flex-1"
          value={value.description}
          onChange={(e) => patch({ description: e.target.value })}
          placeholder={t("fields.description.placeholder")}
        />
        <AmountInput
          className="w-28"
          value={value.amount}
          onChange={(next) => patch({ amount: next })}
          placeholder={t("fields.amount.placeholder")}
          allowExpression
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {showDateChip && (
          <DateChipSelect
            label={t("batch.columns.date")}
            value={value.date}
            onChange={(next) => patch({ date: next })}
            sheetTitle={t("batch.columns.date")}
          />
        )}
        {showAccountChip && (
          <ChipSelect
            label={t("batch.columns.account")}
            value={value.accountId}
            onChange={(next) => patch({ accountId: next })}
            options={accounts.map((account) => ({
              value: account.id,
              label: account.name,
            }))}
            sheetTitle={t("batch.columns.account")}
          />
        )}
        <ChipSelect
          label={t("batch.columns.paymentMethod")}
          value={value.paymentMethod}
          onChange={(next) => patch({ paymentMethod: next })}
          options={paymentMethodFormValues.map((method) => ({
            value: method,
            label: t(`fields.paymentMethod.${method}`),
          }))}
          sheetTitle={t("batch.columns.paymentMethod")}
        />
        <ChipSelect
          label={t("batch.columns.category")}
          value={value.categoryId}
          onChange={(next) => patch({ categoryId: next })}
          options={filteredCategories.map((category) => ({
            value: category.id,
            label: category.name,
          }))}
          sheetTitle={t("batch.columns.category")}
        />
        {/* Only worth asking "who's this for" once there's more than
            just you — see debit-transaction-form.tsx's own comment on
            the same field. */}
        {people.length > 1 && (
          <ChipSelect
            label={t("batch.columns.person")}
            value={value.personId}
            onChange={(next) => patch({ personId: next })}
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
                  onCreated={(person) => patch({ personId: person.id })}
                />
              </div>
            }
          />
        )}
      </div>

      <BatchSplitsFields value={value} onChange={patch} people={people} />
    </>
  );
}
